'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CONFIG,
  getThemeTopBarColor,
  createDefaultState,
  hasLocalHostState,
  loadHostState,
  normalizeHostState,
  saveHostState,
  addLedgerEntry,
  addMistake,
  addTask,
  backfillLedger,
  completeCurrentDirective,
  confirmNextDirective,
  deleteLedgerEntry,
  deleteMistake,
  deleteTask,
  editLedgerEntry,
  editMistake,
  editTask,
  enforceEligibility,
  ensureCurrentDirective,
  formatCompactAmount,
  getSoundOption,
  getSpiritOption,
  SOUND_OPTIONS,
  SPIRIT_OPTIONS,
  TIERED_SKIN_OPTIONS,
  getSkinVisualKey,
  getThemeOption,
  getWealthRank,
  isSoundUnlocked,
  isSpiritUnlocked,
  isThemeUnlocked,
  rerollDirective,
  round2,
  todayStr,
  triggerMistake,
  type HostState,
  type ResolvedThemeMode,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type TaskInput,
  type TaskItem,
  type ThemeMode
} from '@/lib/host-data';
import {
  apiFetchState,
  apiLogin,
  apiPushState,
  apiRegister,
  clearToken,
  loadSavedToken,
  saveToken,
  type SyncStatus
} from '@/lib/cloud-sync';
import { SoundFX } from '@/lib/sound';
import { BackgroundLayers } from '@/components/BackgroundLayers';
import { AuthScreen } from '@/components/AuthScreen';
import { TopBar } from '@/components/TopBar';
import { BottomNav, type TabKey } from '@/components/BottomNav';
import { DirectiveTerminal } from '@/components/DirectiveTerminal';
import type { CompanionMood } from '@/components/SpiritCompanion';
import { ArchiveView, type ArchiveSubtab } from '@/components/ArchiveView';
import {
  BootModal,
  CompleteModal,
  ManualEntryModal,
  SettingsModal,
  ToastContainer,
  UnlockRewardModal,
  type ToastItem,
  type UnlockRewardPayload
} from '@/components/Modals';

function resolveThemeMode(mode: ThemeMode): ResolvedThemeMode {
  if (mode === 'dark' || mode === 'light') return mode;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

function applyAppearance(mode: ThemeMode, accent: StyleTheme): void {
  const resolved = resolveThemeMode(mode);
  document.documentElement.setAttribute('data-mode', resolved);
  const visualKey = getSkinVisualKey(accent);
  const rarity = getThemeOption(accent).rarity || 'common';
  document.documentElement.setAttribute('data-accent', visualKey);
  document.documentElement.setAttribute('data-rarity', rarity);
  document.documentElement.removeAttribute('data-style');
  document.body.setAttribute('data-mode', resolved);
  document.body.setAttribute('data-accent', visualKey);
  document.body.setAttribute('data-rarity', rarity);
  document.body.removeAttribute('data-style');
  const topBarColor = getThemeTopBarColor(accent, resolved);
  document.documentElement.style.backgroundColor = topBarColor;
  document.body.style.backgroundColor = topBarColor;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', topBarColor);
}

export function HostSystemApp() {
  const [state, setState] = useState<HostState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [syncReady, setSyncReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [activeTab, setActiveTab] = useState<TabKey>('directive');
  const [archiveSubtab, setArchiveSubtab] = useState<ArchiveSubtab>('tasks');
  const [bootOpen, setBootOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewStyle, setPreviewStyle] = useState<StyleTheme | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const [previewSpirit, setPreviewSpirit] = useState<SpiritKey | null>(null);
  const spiritPreviewTimerRef = useRef<number | null>(null);
  const [moodOverride, setMoodOverride] = useState<'happy' | 'sad' | null>(null);
  const moodTimerRef = useRef<number | null>(null);
  const [demeritOpen, setDemeritOpen] = useState(false);
  const [completedTask, setCompletedTask] = useState<TaskItem | null>(null);
  const [pendingUnlock, setPendingUnlock] = useState<UnlockRewardPayload | null>(null);
  const prevCoinsRef = useRef<number | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);
  const tokenRef = useRef<string | null>(null);
  const latestStateRef = useRef<HostState>(state);
  const dirtyRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);
  const syncReadyRef = useRef(false);
  const bootedTodayLocalRef = useRef(false);
  const lastPullAtRef = useRef(0);
  const completedTaskRef = useRef<TaskItem | null>(null);
  completedTaskRef.current = completedTask;

  const pushToast = useCallback((msg: string, type: ToastItem['type'] = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, msg, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2200);
  }, []);

  const flushCloudSync = useCallback(
    async (keepalive = false) => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      const token = tokenRef.current;
      if (!token || !dirtyRef.current) return;

      dirtyRef.current = false;
      setSyncStatus('syncing');
      const res = await apiPushState(token, latestStateRef.current, { keepalive });
      if (res.ok) {
        setSyncStatus('synced');
      } else if (res.status === 401) {
        clearToken();
        tokenRef.current = null;
        syncReadyRef.current = false;
        setAuthToken(null);
        setSyncReady(false);
        setBootOpen(false);
        pushToast('密钥已失效，请重新登录', 'warn');
      } else {
        dirtyRef.current = true;
        setSyncStatus('offline');
      }
    },
    [pushToast]
  );

  useEffect(() => {
    let cancelled = false;
    const savedToken = loadSavedToken();
    const local = backfillLedger(loadHostState());
    latestStateRef.current = local;
    setState(local);
    saveHostState(local);
    SoundFX.enabled = local.sound !== false;
    SoundFX.theme = local.soundTheme;
    applyAppearance(local.themeMode, local.style);

    const unlockAudio = () => SoundFX.unlock();
    document.addEventListener('pointerdown', unlockAudio, { passive: true });
    document.addEventListener('touchstart', unlockAudio, { passive: true });

    if (!savedToken) {
      tokenRef.current = null;
      syncReadyRef.current = false;
      setAuthToken(null);
      setAuthChecked(true);
      setHydrated(true);
      return () => {
        cancelled = true;
        document.removeEventListener('pointerdown', unlockAudio);
        document.removeEventListener('touchstart', unlockAudio);
      };
    }

    tokenRef.current = savedToken;
    setAuthToken(savedToken);
    setAuthChecked(true);
    setHydrated(true);
    if (local.bootDate !== todayStr()) {
      setBootOpen(true);
    }

    setSyncStatus('syncing');
    apiFetchState(savedToken).then(async (res) => {
      if (cancelled) return;
      if (res.ok) {
        let merged = res.state ? normalizeHostState(res.state) : local;
        if (bootedTodayLocalRef.current) {
          merged = { ...merged, booted: true, bootDate: todayStr() };
          saveHostState(merged);
          dirtyRef.current = true;
        } else {
          saveHostState(merged);
          if (merged.bootDate === todayStr()) {
            setBootOpen(false);
          } else {
            setBootOpen(true);
          }
        }
        latestStateRef.current = merged;
        SoundFX.enabled = merged.sound !== false;
        SoundFX.theme = merged.soundTheme;
        applyAppearance(merged.themeMode, merged.style);
        setState(merged);
        syncReadyRef.current = true;
        setSyncReady(true);
        if (dirtyRef.current) {
          await flushCloudSync(false);
        } else {
          setSyncStatus('synced');
        }
      } else if (res.status === 401) {
        clearToken();
        tokenRef.current = null;
        syncReadyRef.current = false;
        setAuthToken(null);
        setSyncReady(false);
        setBootOpen(false);
        setSyncStatus('idle');
        pushToast('密钥无效，请重新登录', 'warn');
      } else {
        syncReadyRef.current = true;
        setSyncReady(true);
        setSyncStatus('offline');
      }
    });

    return () => {
      cancelled = true;
      document.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('touchstart', unlockAudio);
    };
  }, [flushCloudSync, pushToast]);

  const updateState = useCallback(
    (updater: (prev: HostState) => HostState) => {
      setState((prev) => {
        const rawNext = updater(prev);
        if (rawNext === prev) return prev;
        const { state: next, eligibility } = enforceEligibility(rawNext);
        if (eligibility.styleDowngradedFrom) {
          applyAppearance(next.themeMode, next.style);
          const fromOpt = getThemeOption(eligibility.styleDowngradedFrom);
          const nextOpt = getThemeOption(next.style);
          const msg = nextOpt.minCoins
            ? `余额跌破 ${fromOpt.tierTag}，皮肤已降级为「${nextOpt.label}」`
            : `余额跌破 ${fromOpt.tierTag}，专属皮肤已收回为「${nextOpt.label}」`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        }
        if (eligibility.soundDowngradedFrom) {
          SoundFX.theme = next.soundTheme;
          const fromSound = getSoundOption(eligibility.soundDowngradedFrom);
          const nextSound = getSoundOption(next.soundTheme);
          const msg = `余额跌破 ${fromSound.tierTag}，音效已降级为「${nextSound.label}」`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        }
        if (eligibility.spiritDowngradedFrom) {
          const fromSpirit = getSpiritOption(eligibility.spiritDowngradedFrom);
          const msg = next.companion.spirit
            ? `余额跌破 ${fromSpirit.tierTag}，灵兽已降级为「${getSpiritOption(next.companion.spirit).label}」`
            : `余额跌破 ${fromSpirit.tierTag}，「${fromSpirit.label}」已暂时离开`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        } else if (eligibility.spiritAutoUnlocked) {
          const unlockedOpt = getSpiritOption(eligibility.spiritAutoUnlocked);
          window.setTimeout(
            () => pushToast(`余额达 ${unlockedOpt.tierTag}，「${unlockedOpt.label}」已前来伴行！`, 'ok'),
            0
          );
        }
        if (next.coins !== prev.coins) {
          const nextMood: 'happy' | 'sad' = next.coins > prev.coins ? 'happy' : 'sad';
          window.setTimeout(() => {
            if (moodTimerRef.current !== null) window.clearTimeout(moodTimerRef.current);
            setMoodOverride(nextMood);
            moodTimerRef.current = window.setTimeout(() => {
              moodTimerRef.current = null;
              setMoodOverride(null);
            }, 8000);
          }, 0);
        }
        saveHostState(next);
        latestStateRef.current = next;
        if (tokenRef.current) {
          dirtyRef.current = true;
          if (syncReadyRef.current) {
            if (pushTimerRef.current !== null) {
              window.clearTimeout(pushTimerRef.current);
            }
            pushTimerRef.current = window.setTimeout(() => {
              void flushCloudSync(false);
            }, 400);
          }
        }
        return next;
      });
    },
    [flushCloudSync, pushToast]
  );

  // 校验当前指令是否仍在预设时间与星期内：仍在则保留；过点未完成则暂存并抽新指令，优先恢复到期老任务
  const ensureCurrent = useCallback(() => {
    updateState((prev) =>
      ensureCurrentDirective(prev, { holdEmpty: Boolean(completedTaskRef.current) })
    );
  }, [updateState]);

  useEffect(() => {
    const onHide = () => {
      if (dirtyRef.current && tokenRef.current) {
        void flushCloudSync(true);
      }
    };
    const pullCloudAndCheck = () => {
      const nowTs = Date.now();
      const token = tokenRef.current;
      if (!token || !syncReadyRef.current) return;
      if (dirtyRef.current) {
        void flushCloudSync(false).finally(() => ensureCurrent());
        return;
      }
      if (nowTs - lastPullAtRef.current < 2000) {
        ensureCurrent();
        return;
      }
      lastPullAtRef.current = nowTs;
      void apiFetchState(token)
        .then((res) => {
          if (!res.ok || !res.state || dirtyRef.current) return;
          const remote = normalizeHostState(res.state);
          const merged =
            bootedTodayLocalRef.current && remote.bootDate !== todayStr()
              ? { ...remote, booted: true, bootDate: todayStr() }
              : remote;
          const prevState = latestStateRef.current;
          if (JSON.stringify(merged) !== JSON.stringify(prevState)) {
            const addedLedger = merged.ledger.length - prevState.ledger.length;
            const coinsDelta = round2(merged.coins - prevState.coins);
            latestStateRef.current = merged;
            saveHostState(merged);
            SoundFX.enabled = merged.sound !== false;
        SoundFX.theme = merged.soundTheme;
            applyAppearance(merged.themeMode, merged.style);
            setState(merged);
            if (addedLedger > 0) {
              pushToast(
                `云端同步：新增 ${addedLedger} 笔账目（${coinsDelta >= 0 ? '+' : '-'}¥${Math.abs(coinsDelta)}）`,
                coinsDelta >= 0 ? 'ok' : 'warn'
              );
            }
          }
          setSyncStatus('synced');
        })
        .finally(() => {
          ensureCurrent();
        });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        onHide();
        return;
      }
      pullCloudAndCheck();
    };
    const onFocus = () => {
      pullCloudAndCheck();
    };
    const onOnline = () => {
      if (dirtyRef.current && tokenRef.current && syncReadyRef.current) {
        void flushCloudSync(false);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('online', onOnline);
    };
  }, [ensureCurrent, flushCloudSync, pushToast]);

  useEffect(() => {
    applyAppearance(state.themeMode, state.style);
    if (state.themeMode !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyAppearance('system', state.style);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [state.themeMode, state.style]);

  const currentTask = state.tasks.find((t) => t.id === state.currentTaskId) || null;
  const displayTask = currentTask || completedTask;

  const handleSetThemeMode = (themeMode: ThemeMode) => {
    applyAppearance(themeMode, state.style);
    updateState((prev) => ({ ...prev, themeMode }));
    SoundFX.ding();
  };

  const clearStylePreview = useCallback(() => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewStyle(null);
    applyAppearance(latestStateRef.current.themeMode, latestStateRef.current.style);
  }, []);

  const handleSetStyle = (style: StyleTheme) => {
    if (!isThemeUnlocked(style, state.coins)) {
      const opt = getThemeOption(style);
      const minCoins = opt.minCoins ?? 0;
      const gap = Math.max(0, minCoins - state.coins);
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
      setPreviewStyle(style);
      applyAppearance(state.themeMode, style);
      setActiveTab('directive');
      setSettingsOpen(false);
      SoundFX.ding();
      pushToast(
        `全屏预览「${opt.label}」6 秒（不保存）：达 ${opt.tierTag} 可启用，差 ¥${formatCompactAmount(gap)}`,
        'info'
      );
      previewTimerRef.current = window.setTimeout(() => {
        previewTimerRef.current = null;
        setPreviewStyle(null);
        applyAppearance(latestStateRef.current.themeMode, latestStateRef.current.style);
      }, 6000);
      return;
    }
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewStyle(null);
    applyAppearance(state.themeMode, style);
    updateState((prev) => ({ ...prev, style }));
    if (style.startsWith('gv')) {
      setActiveTab('directive');
      setSettingsOpen(false);
    }
    SoundFX.ding();
  };

  const handleSetSoundTheme = (soundTheme: SoundTheme) => {
    const opt = getSoundOption(soundTheme);
    if (!isSoundUnlocked(soundTheme, state.coins)) {
      const gap = Math.max(0, opt.minCoins - state.coins);
      SoundFX.preview(soundTheme);
      pushToast(
        `试听「${opt.label}」（不保存）：达 ${opt.tierTag} 可启用，差 ¥${formatCompactAmount(gap)}`,
        'info'
      );
      return;
    }
    if (state.sound && state.soundTheme === soundTheme) {
      SoundFX.enabled = false;
      updateState((prev) => ({ ...prev, sound: false }));
      pushToast('已关闭提示音', 'info');
      return;
    }
    SoundFX.enabled = true;
    SoundFX.theme = soundTheme;
    updateState((prev) => ({ ...prev, sound: true, soundTheme }));
    SoundFX.preview(soundTheme);
  };

  const clearSpiritPreview = useCallback(() => {
    if (spiritPreviewTimerRef.current !== null) {
      window.clearTimeout(spiritPreviewTimerRef.current);
      spiritPreviewTimerRef.current = null;
    }
    setPreviewSpirit(null);
  }, []);

  const handleSelectSpirit = (spirit: SpiritKey) => {
    const opt = getSpiritOption(spirit);
    if (!isSpiritUnlocked(spirit, state.coins)) {
      const gap = Math.max(0, opt.minCoins - state.coins);
      if (spiritPreviewTimerRef.current !== null) {
        window.clearTimeout(spiritPreviewTimerRef.current);
      }
      setPreviewSpirit(spirit);
      setActiveTab('directive');
      setSettingsOpen(false);
      SoundFX.ding();
      pushToast(
        `预览「${opt.label}」6 秒（不保存）：达 ${opt.tierTag} 现身派发任务，差 ¥${formatCompactAmount(gap)}`,
        'info'
      );
      spiritPreviewTimerRef.current = window.setTimeout(() => {
        spiritPreviewTimerRef.current = null;
        setPreviewSpirit(null);
      }, 6000);
      return;
    }
    clearSpiritPreview();
    const curActive = state.companion.hidden ? null : (state.companion.spirit || 'mycat');
    if (curActive === spirit) {
      updateState((prev) => ({
        ...prev,
        companion: { ...prev.companion, hidden: true }
      }));
      SoundFX.ding();
      pushToast('已取消伴行灵兽，可随时重新选择', 'info');
      return;
    }
    updateState((prev) => ({
      ...prev,
      companion: { spirit, hidden: false }
    }));
    SoundFX.ding();
  };


  const handleToggleSound = () => {
    const nextEnabled = !state.sound;
    SoundFX.enabled = nextEnabled;
    updateState((prev) => ({ ...prev, sound: nextEnabled }));
    if (nextEnabled) SoundFX.ding();
  };

  useEffect(() => {
    if (!hydrated || !authToken || !syncReady) return;
    ensureCurrent();
  }, [hydrated, authToken, syncReady, ensureCurrent]);

  // 自动检测身价跨过新阶级 / 皮肤 / 灵兽 / 提示音解锁门槛并弹窗提示一键换上
  useEffect(() => {
    if (!hydrated || !authToken || !syncReady) {
      prevCoinsRef.current = null;
      return;
    }
    const prev = prevCoinsRef.current;
    const next = state.coins;
    prevCoinsRef.current = next;
    if (prev === null || next <= prev) return;

    const newSkins = TIERED_SKIN_OPTIONS.filter((o) => {
      const m = o.minCoins ?? 0;
      return m > 0 && prev < m && next >= m;
    });
    const newSpirits = SPIRIT_OPTIONS.filter((o) => o.minCoins > 0 && prev < o.minCoins && next >= o.minCoins);
    const newSounds = SOUND_OPTIONS.filter((o) => o.minCoins > 0 && prev < o.minCoins && next >= o.minCoins);
    const prevRank = getWealthRank(prev);
    const nextRank = getWealthRank(next);
    const rankUp = nextRank.minCoins > prevRank.minCoins ? nextRank : null;

    if (!rankUp && newSkins.length === 0 && newSpirits.length === 0 && newSounds.length === 0) return;

    setPendingUnlock((cur) => {
      const mergeByKey = <T extends { key: string }>(a: T[], b: T[]) => {
        const seen = new Set(a.map((x) => x.key));
        return [...a, ...b.filter((x) => !seen.has(x.key))];
      };
      return {
        rankUp: rankUp || cur?.rankUp || null,
        skins: mergeByKey(cur?.skins || [], newSkins),
        spirits: mergeByKey(cur?.spirits || [], newSpirits),
        sounds: mergeByKey(cur?.sounds || [], newSounds)
      };
    });
  }, [hydrated, authToken, syncReady, state.coins]);

  const handleCompleteCurrentTask = () => {
    const result = completeCurrentDirective(latestStateRef.current);
    if (!result) return;
    updateState((prev) => completeCurrentDirective(prev)?.state ?? prev);
    SoundFX.levelUp();
    setCompletedTask(result.completedTask);
  };

  const handleConfirmNextDirective = () => {
    setCompletedTask(null);
    updateState((prev) => confirmNextDirective(prev));
    SoundFX.ding();
  };

  // 主动汇报违纪：记一笔过，直接扣赏金（可扣成负数，欠账）
  const handleManualEntry = (title: string, amount: number) => {
    const isDeduction = amount < 0;
    const hadStreak = isDeduction && state.streak > 0;
    updateState((prev) => addLedgerEntry(prev, { title, amount }).state);
    setDemeritOpen(false);
    SoundFX.ding();
    pushToast(
      amount > 0
        ? `已记账，增加 ¥${amount}`
        : hadStreak
          ? `已记账，扣除 ¥${-amount}，连胜已归零`
          : `已记账，扣除 ¥${-amount}`,
      amount > 0 ? 'ok' : 'warn'
    );
  };

  const handleTimerDone = useCallback(() => {
    SoundFX.levelUp();
    pushToast('倒计时结束，确认完成领取赏金', 'ok');
  }, [pushToast]);

  const handleAddTask = (payload: TaskInput) => {
    updateState((prev) => addTask(prev, payload));
    SoundFX.ding();
    pushToast('新指令已存入指令池', 'ok');
    setTimeout(ensureCurrent, 0);
  };

  const handleEditTask = (id: number, patch: TaskInput) => {
    updateState((prev) => editTask(prev, id, patch));
    SoundFX.ding();
    pushToast('指令已更新', 'ok');
    // 改完时间或星期后立刻校验：当前指令若不在时段内则暂存换班
    setTimeout(ensureCurrent, 0);
  };

  const handleReroll = () => {
    const preview = rerollDirective(latestStateRef.current);
    if (!preview.ok) {
      pushToast(
        'reason' in preview && preview.reason === 'limit_reached'
          ? `今日换签已达上限（${CONFIG.rerollMax}/${CONFIG.rerollMax}）`
          : '当前时间没有别的指令可换',
        'warn'
      );
      return;
    }
    updateState((prev) => {
      const res = rerollDirective(prev);
      return res.ok ? res.state : prev;
    });
    SoundFX.ding();
    pushToast(preview.cost > 0 ? `已换一条，扣 ¥${preview.cost}` : '已免费换一条', 'ok');
  };

  const handleDeleteTask = (id: number) => {
    const preview = deleteTask(latestStateRef.current, id);
    if (!preview.ok) {
      pushToast('指令池至少保留 1 条指令', 'warn');
      return;
    }
    updateState((prev) => {
      const res = deleteTask(prev, id);
      return res.ok ? res.state : prev;
    });
    pushToast('指令已移除', 'info');
  };

  const handleAddMistake = (title: string, cost: number) => {
    updateState((prev) => addMistake(prev, { title, cost }));
    SoundFX.ding();
    pushToast('已添加违纪项', 'ok');
  };

  const handleEditMistake = (id: number, title: string, cost: number) => {
    updateState((prev) => editMistake(prev, id, { title, cost }));
    SoundFX.ding();
    pushToast('已更新', 'ok');
  };

  const handleDeleteMistake = (id: number) => {
    updateState((prev) => deleteMistake(prev, id));
    pushToast('已删除', 'info');
  };

  const handleTriggerMistake = (id: number) => {
    const target = state.mistakes.find((m) => m.id === id);
    if (!target) return;
    const hadStreak = state.streak > 0;
    updateState((prev) => {
      const res = triggerMistake(prev, { id });
      return res.ok ? res.state : prev;
    });
    SoundFX.ding();
    pushToast(
      hadStreak ? `已扣 ¥${target.cost}（${target.title}），连胜已归零` : `已扣 ¥${target.cost}（${target.title}）`,
      'warn'
    );
  };

  const handleEditLedger = (id: number, title: string, amount: number) => {
    if (!state.ledger.some((e) => e.id === id)) return;
    updateState((prev) => editLedgerEntry(prev, id, { title, amount })?.state ?? prev);
    SoundFX.ding();
    pushToast('账目已更新', 'ok');
  };

  const handleDeleteLedger = (id: number) => {
    if (!state.ledger.some((e) => e.id === id)) return;
    updateState((prev) => deleteLedgerEntry(prev, id)?.state ?? prev);
    SoundFX.ding();
    pushToast('已撤销该笔账目', 'info');
  };

  const handleSaveName = (name: string) => {
    updateState((prev) => ({ ...prev, name }));
    setSettingsOpen(false);
    SoundFX.ding();
    pushToast('宿主称谓已更新', 'ok');
  };

  const handleExportData = () => {
    const payload = {
      app: 'host_system_v2',
      version: 2,
      exportedAt: new Date().toISOString(),
      state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const name = `宿主系统备份-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
      d.getDate()
    ).padStart(2, '0')}.json`;
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    SoundFX.ding();
    pushToast(`备份已导出：${name}`, 'ok');
  };

  const handleRegister = async (token: string): Promise<string | null> => {
    const initial = hasLocalHostState() ? backfillLedger(loadHostState()) : createDefaultState();
    const res = await apiRegister(token, initial);
    if (!res.ok) return res.error || '注册失败';

    saveToken(token);
    tokenRef.current = token;
    dirtyRef.current = false;
    syncReadyRef.current = true;
    saveHostState(initial);
    latestStateRef.current = initial;
    SoundFX.enabled = initial.sound !== false;
      SoundFX.theme = initial.soundTheme;
    applyAppearance(initial.themeMode, initial.style);
    setAuthToken(token);
    setState(initial);
    setSyncReady(true);
    setSyncStatus('synced');
    if (initial.bootDate !== todayStr()) {
      setBootOpen(true);
    }
    SoundFX.levelUp();
    pushToast('绑定成功，云端存档已开启', 'ok');
    return null;
  };

  const handleLogin = async (token: string): Promise<string | null> => {
    const res = await apiLogin(token);
    if (!res.ok) return res.error || '登录失败';

    const next = res.state ? normalizeHostState(res.state) : createDefaultState();
    saveToken(token);
    tokenRef.current = token;
    dirtyRef.current = false;
    syncReadyRef.current = true;
    saveHostState(next);
    latestStateRef.current = next;
    SoundFX.enabled = next.sound !== false;
    SoundFX.theme = next.soundTheme;
    applyAppearance(next.themeMode, next.style);
    setAuthToken(token);
    setState(next);
    setSyncReady(true);
    setSyncStatus('synced');
    if (next.bootDate !== todayStr()) {
      setBootOpen(true);
    } else {
      setBootOpen(false);
    }
    SoundFX.levelUp();
    pushToast('登录成功，已同步云端进度', 'ok');
    return null;
  };

  const handleLogout = async () => {
    if (dirtyRef.current && tokenRef.current) {
      await flushCloudSync(true);
    }
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    clearToken();
    tokenRef.current = null;
    dirtyRef.current = false;
    syncReadyRef.current = false;
    bootedTodayLocalRef.current = false;
    try {
      localStorage.removeItem(CONFIG.storageKey);
    } catch {
      // Ignore storage errors
    }
    const fresh = createDefaultState();
    latestStateRef.current = fresh;
    SoundFX.enabled = fresh.sound !== false;
      SoundFX.theme = fresh.soundTheme;
    applyAppearance(fresh.themeMode, fresh.style);
    setState(fresh);
    setSettingsOpen(false);
    setBootOpen(false);
    setActiveTab('directive');
    setAuthToken(null);
    setSyncReady(false);
    setSyncStatus('idle');
    pushToast('已切换账号', 'info');
  };

  const handleCopyToken = async () => {
    if (!authToken) return;
    try {
      await navigator.clipboard.writeText(authToken);
      SoundFX.ding();
      pushToast('密钥已复制', 'ok');
    } catch {
      pushToast('复制失败，请手动保存密钥', 'warn');
    }
  };

  const handleCopyApiGuide = async () => {
    if (!authToken) return;
    const base = window.location.origin;
    const guide = [
      '宿主系统 AI 记账接口说明：',
      `Base URL: ${base}`,
      `Token: ${authToken}`,
      `认证头: Authorization: Bearer ${authToken}`,
      '',
      '1) 直接记账/扣钱（负数扣款，正数加款）:',
      `curl -X POST "${base}/api/ledger" -H "Authorization: Bearer ${authToken}" -H "Content-Type: application/json" -d '{"title":"骂AI","amount":-20}'`,
      '',
      '2) 触发预设违纪项扣款:',
      `curl -X POST "${base}/api/mistakes/trigger" -H "Authorization: Bearer ${authToken}" -H "Content-Type: application/json" -d '{"title":"晚睡"}'`,
      '',
      '3) 查询余额、汇总与近期账单:',
      `curl -H "Authorization: Bearer ${authToken}" "${base}/api/summary"`,
      '',
      '4) 撤销指定账目:',
      `curl -X DELETE -H "Authorization: Bearer ${authToken}" "${base}/api/ledger/<ID>"`
    ].join('\n');
    try {
      await navigator.clipboard.writeText(guide);
      SoundFX.ding();
      pushToast('AI 接入模板已复制', 'ok');
    } catch {
      pushToast('复制失败，请手动复制密钥', 'warn');
    }
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const imported = parsed.state || parsed;
        if (!imported || !Array.isArray(imported.tasks)) {
          pushToast('备份文件缺少指令数据，导入失败', 'warn');
          return;
        }
        if (!window.confirm('导入将整体覆盖当前进度与指令库，确认继续？')) return;
        const nextState = normalizeHostState(imported);
        applyAppearance(nextState.themeMode, nextState.style);
        updateState(() => nextState);
        setSettingsOpen(false);
        setActiveTab('directive');
        SoundFX.levelUp();
        pushToast('导入成功，已恢复并同步进度', 'ok');
      } catch {
        pushToast('文件不是合法 JSON，导入失败', 'warn');
      }
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    if (!window.confirm('确认重置所有赏金与指令池为初始状态？')) return;
    const fresh = createDefaultState();
    applyAppearance(fresh.themeMode, fresh.style);
    updateState(() => fresh);
    setSettingsOpen(false);
    setActiveTab('directive');
    pushToast('系统已重置为初始状态', 'info');
  };

  if (!hydrated || !authChecked) {
    return <div className="min-h-[100dvh] bg-bg-base" />;
  }

  if (!authToken) {
    return (
      <>
        <BackgroundLayers styleTheme={previewStyle ?? state.style} />
        <AuthScreen onLogin={handleLogin} onRegister={handleRegister} />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  return (
    <>
      <BackgroundLayers styleTheme={previewStyle ?? state.style} />

      <TopBar
        styleTheme={previewStyle ?? state.style}
        coins={state.coins}
        onOpenManualEntry={() => setDemeritOpen((v) => !v)}
        onOpenSettings={() => {
          setSettingsOpen(true);
          SoundFX.ding();
        }}
      />

      <div className={activeTab === 'directive' ? 'app-shell app-shell-fixed' : 'app-shell'}>
        {activeTab === 'directive' && (
          <DirectiveTerminal
            state={state}
            activeStyle={previewStyle ?? state.style}
            task={displayTask}
            spirit={
              previewSpirit ??
              (state.companion.hidden ? null : (state.companion.spirit || 'mycat'))
            }
            spiritMood={
              (moodOverride ??
                (state.timer && state.timer.endsAt ? 'focus' : 'idle')) as CompanionMood
            }
            isSpiritPreview={!!previewSpirit}
            onSpiritTap={(msg) => {
              SoundFX.ding();
              pushToast(msg, 'info');
            }}
            onComplete={handleCompleteCurrentTask}
            onReroll={handleReroll}
            rerollCount={state.rerollDate === todayStr() ? state.rerollCount : 0}
            rerollMax={CONFIG.rerollMax}
            onTimerDone={handleTimerDone}
            onTimerChange={(timer) => updateState((prev) => ({ ...prev, timer }))}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            state={state}
            subtab={archiveSubtab}
            onChangeSubtab={setArchiveSubtab}
            onAddTask={handleAddTask}
            onEditTask={handleEditTask}
            onDeleteTask={handleDeleteTask}
            onTriggerMistake={handleTriggerMistake}
            onAddMistake={handleAddMistake}
            onEditMistake={handleEditMistake}
            onDeleteMistake={handleDeleteMistake}
            onEditLedger={handleEditLedger}
            onDeleteLedger={handleDeleteLedger}
          />
        )}

        <BottomNav
          activeTab={activeTab}
          hasPenalty={false}
          onSwitchTab={(tab) => {
            setActiveTab(tab);
            if (tab === 'directive') ensureCurrent();
            SoundFX.ding();
          }}
        />
      </div>

      <ManualEntryModal
        open={demeritOpen}
        onClose={() => setDemeritOpen(false)}
        onSubmit={handleManualEntry}
      />

      <BootModal
        open={bootOpen}
        onEnter={() => {
          bootedTodayLocalRef.current = true;
          setBootOpen(false);
          updateState((prev) => ({ ...prev, booted: true, bootDate: todayStr() }));
          SoundFX.ding();
          pushToast('宿主终端已就位，开始今日行动', 'ok');
        }}
      />

      <CompleteModal
        task={completedTask}
        streak={state.streak}
        onConfirmNext={handleConfirmNextDirective}
      />

      <UnlockRewardModal
        payload={completedTask ? null : pendingUnlock}
        currentStyle={state.style}
        currentSpirit={state.companion.hidden ? null : (state.companion.spirit || 'mycat')}
        soundEnabled={state.sound}
        currentSound={state.soundTheme}
        onUseStyle={(style) => {
          handleSetStyle(style);
          pushToast('已换上新主题皮肤', 'ok');
        }}
        onUseSpirit={(spirit) => {
          clearSpiritPreview();
          updateState((prev) => ({ ...prev, companion: { spirit, hidden: false } }));
          SoundFX.ding();
          pushToast('已换上新伴行灵兽', 'ok');
        }}
        onUseSound={(sound) => {
          SoundFX.enabled = true;
          SoundFX.theme = sound;
          updateState((prev) => ({ ...prev, sound: true, soundTheme: sound }));
          SoundFX.preview(sound);
          pushToast('已启用新提示音', 'ok');
        }}
        onOpenSettings={() => {
          setSettingsOpen(true);
          SoundFX.ding();
        }}
        onClose={() => setPendingUnlock(null)}
      />

      <SettingsModal
        open={settingsOpen}
        hostName={state.name}
        coins={state.coins}
        themeMode={state.themeMode}
        styleTheme={state.style}
        previewStyle={previewStyle}
        soundEnabled={state.sound}
        soundTheme={state.soundTheme}
        spirit={state.companion.hidden ? null : (state.companion.spirit || 'mycat')}
        previewSpirit={previewSpirit}
        authToken={authToken}
        syncStatus={syncStatus}
        onClose={() => {
          clearStylePreview();
          clearSpiritPreview();
          setSettingsOpen(false);
        }}
        onSaveName={handleSaveName}
        onSetThemeMode={handleSetThemeMode}
        onSetStyle={handleSetStyle}
        onToggleSound={handleToggleSound}
        onSetSoundTheme={handleSetSoundTheme}
        onSelectSpirit={handleSelectSpirit}
        onCopyToken={handleCopyToken}
        onCopyApiGuide={handleCopyApiGuide}
        onLogout={() => void handleLogout()}
        onExportData={handleExportData}
        onImportFile={handleImportFile}
        onResetAll={handleResetAll}
      />

      <ToastContainer toasts={toasts} />
    </>
  );
}
