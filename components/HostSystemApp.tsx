'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CONFIG,
  getThemeTopBarColor,
  nowStamp,
  createDefaultState,
  hasLocalHostState,
  loadHostState,
  normalizeHostState,
  saveHostState,
  backfillLedger,
  calcTaskReward,
  calcTaskRewardWithStreak,
  formatCompactAmount,
  getSoundOption,
  getSpiritOption,
  SOUND_OPTIONS,
  SPIRIT_OPTIONS,
  TIERED_SKIN_OPTIONS,
  getSkinVisualKey,
  getThemeOption,
  getWealthRank,
  getTaskCooldownRemainingMs,
  isSoundUnlocked,
  isSpiritUnlocked,
  isTaskEligible,
  isThemeUnlocked,
  resolveAllowedSoundTheme,
  resolveAllowedSpirit,
  resolveAllowedStyle,
  pickNextTask,
  rerollCost,
  round2,
  todayStr,
  type HostState,
  type RepeatMode,
  type ResolvedThemeMode,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type TaskItem,
  type ThemeMode,
  type TimeWindow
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
        const checkedStyle = resolveAllowedStyle(rawNext.style, rawNext.coins);
        const checkedSound = resolveAllowedSoundTheme(rawNext.soundTheme, rawNext.coins);
        const checkedSpirit = resolveAllowedSpirit(rawNext.companion.spirit, rawNext.coins);
        const next =
          checkedStyle.style !== rawNext.style ||
          checkedSound.soundTheme !== rawNext.soundTheme ||
          checkedSpirit.spirit !== rawNext.companion.spirit
            ? {
                ...rawNext,
                style: checkedStyle.style,
                soundTheme: checkedSound.soundTheme,
                companion: { ...rawNext.companion, spirit: checkedSpirit.spirit }
              }
            : rawNext;
        if (checkedStyle.downgradedFrom) {
          applyAppearance(next.themeMode, next.style);
          const fromOpt = getThemeOption(checkedStyle.downgradedFrom);
          const nextOpt = getThemeOption(next.style);
          const msg = nextOpt.minCoins
            ? `余额跌破 ${fromOpt.tierTag}，皮肤已降级为「${nextOpt.label}」`
            : `余额跌破 ${fromOpt.tierTag}，专属皮肤已收回为「${nextOpt.label}」`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        }
        if (checkedSound.downgradedFrom) {
          SoundFX.theme = next.soundTheme;
          const fromSound = getSoundOption(checkedSound.downgradedFrom);
          const nextSound = getSoundOption(next.soundTheme);
          const msg = `余额跌破 ${fromSound.tierTag}，音效已降级为「${nextSound.label}」`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        }
        if (checkedSpirit.downgradedFrom) {
          const fromSpirit = getSpiritOption(checkedSpirit.downgradedFrom);
          const msg = next.companion.spirit
            ? `余额跌破 ${fromSpirit.tierTag}，灵兽已降级为「${getSpiritOption(next.companion.spirit).label}」`
            : `余额跌破 ${fromSpirit.tierTag}，「${fromSpirit.label}」已暂时离开`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        } else if (checkedSpirit.autoUnlocked) {
          const unlockedOpt = getSpiritOption(checkedSpirit.autoUnlocked);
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
    updateState((prev) => {
      if (prev.currentTaskId === 0 && completedTaskRef.current) return prev;
      const now = new Date();
      const cur = prev.tasks.find((t) => t.id === prev.currentTaskId) || null;

      const hasActiveTimer = !!(cur && prev.timer && prev.timer.taskId === cur.id);
      if (cur && (isTaskEligible(cur, now) || hasActiveTimer)) return prev;

      const taskIds = new Set(prev.tasks.map((t) => t.id));
      const deferred = prev.deferredTaskIds.filter((id) => taskIds.has(id));
      if (cur && getTaskCooldownRemainingMs(cur, now) === 0 && !deferred.includes(cur.id)) {
        deferred.push(cur.id);
      }

      const restoredId =
        deferred.find((id) => {
          const candidate = prev.tasks.find((t) => t.id === id);
          return !!candidate && isTaskEligible(candidate, now);
        }) ?? 0;

      const nextDeferred = restoredId ? deferred.filter((id) => id !== restoredId) : deferred;
      const nextId = restoredId || pickNextTask(prev.tasks, 0, now);

      const deferredSame =
        nextDeferred.length === prev.deferredTaskIds.length &&
        nextDeferred.every((id, idx) => id === prev.deferredTaskIds[idx]);
      if (nextId === prev.currentTaskId && deferredSame) return prev;

      return {
        ...prev,
        deferredTaskIds: nextDeferred,
        currentTaskId: nextId,
        timer: nextId !== prev.currentTaskId ? null : prev.timer,
        directiveSeq: nextId && nextId !== prev.currentTaskId ? prev.directiveSeq + 1 : prev.directiveSeq
      };
    });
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
    if (!currentTask) return;
    const reward = calcTaskRewardWithStreak(currentTask.ratePerMin, currentTask.minutes, state.streak);
    const snapshot: TaskItem = { ...currentTask, coins: reward };
    const today = todayStr();
    const at = nowStamp();
    updateState((prev) => ({
      ...prev,
      coins: round2(prev.coins + reward),
      completed: prev.completed + 1,
      streak: prev.streak + 1,
      currentTaskId: 0,
      timer: null,
      deferredTaskIds: prev.deferredTaskIds.filter((id) => id !== currentTask.id),
      ledger: [
        ...prev.ledger,
        { id: Date.now(), title: currentTask.title, amount: reward, at }
      ],
      tasks: prev.tasks.map((t) =>
        t.id === currentTask.id
          ? {
              ...t,
              completedCount: (t.completedCount || 0) + 1,
              lastDoneAt: Date.now(),
              doneDate: today,
              todayDate: today,
              todayCount: (t.todayDate === today ? t.todayCount || 0 : 0) + 1
            }
          : t
      )
    }));
    SoundFX.levelUp();
    setCompletedTask(snapshot);
  };

  const handleConfirmNextDirective = () => {
    setCompletedTask(null);
    updateState((prev) => {
      const now = new Date();
      const restoredId =
        prev.deferredTaskIds.find((id) => {
          const candidate = prev.tasks.find((t) => t.id === id);
          return !!candidate && isTaskEligible(candidate, now);
        }) ?? 0;
      const deferredTaskIds = restoredId
        ? prev.deferredTaskIds.filter((id) => id !== restoredId)
        : prev.deferredTaskIds;
      const nextId = restoredId || pickNextTask(prev.tasks, 0, now);
      return {
        ...prev,
        deferredTaskIds,
        currentTaskId: nextId,
        timer: null,
        directiveSeq: nextId ? prev.directiveSeq + 1 : prev.directiveSeq
      };
    });
    SoundFX.ding();
  };

  // 主动汇报违纪：记一笔过，直接扣赏金（可扣成负数，欠账）
  const handleManualEntry = (title: string, amount: number) => {
    const isDeduction = amount < 0;
    const hadStreak = isDeduction && state.streak > 0;
    updateState((prev) => ({
      ...prev,
      streak: isDeduction ? 0 : prev.streak,
      coins: round2(prev.coins + amount),
      ledger: [...prev.ledger, { id: Date.now(), title, amount, at: nowStamp() }]
    }));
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

  const handleAddTask = (payload: {
    title: string;
    desc: string;
    minutes: number;
    ratePerMin: number;
    startTime: string;
    endTime: string;
    timeWindows: TimeWindow[];
    weekdays: number[];
    repeatMode: RepeatMode;
    minIntervalMinutes: number;
  }) => {
    const newId = Math.max(100, state.tasks.reduce((m, t) => Math.max(m, t.id), 0)) + 1;
    const minIntervalMinutes = Math.max(0, payload.minIntervalMinutes);
    const repeatMode: RepeatMode = minIntervalMinutes < 1440 ? 'multi' : 'once';
    const newTask: TaskItem = {
      id: newId,
      title: payload.title,
      desc: payload.desc || '按指令认真执行，完成后自动抽下一条。',
      minutes: payload.minutes,
      ratePerMin: payload.ratePerMin,
      coins: calcTaskReward(payload.ratePerMin, payload.minutes),
      startTime: payload.startTime,
      endTime: payload.endTime,
      timeWindows: payload.timeWindows,
      weekdays: payload.weekdays,
      repeatMode,
      minIntervalMinutes,
      completedCount: 0
    };
    updateState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks]
    }));
    SoundFX.ding();
    pushToast('新指令已存入指令池', 'ok');
    setTimeout(ensureCurrent, 0);
  };

  const handleEditTask = (
    id: number,
    patch: {
      title: string;
      desc: string;
      minutes: number;
      ratePerMin: number;
      startTime: string;
      endTime: string;
      timeWindows: TimeWindow[];
      weekdays: number[];
      repeatMode: RepeatMode;
      minIntervalMinutes: number;
    }
  ) => {
    const coins = calcTaskReward(patch.ratePerMin, patch.minutes);
    const minIntervalMinutes = Math.max(0, patch.minIntervalMinutes);
    const repeatMode: RepeatMode = minIntervalMinutes < 1440 ? 'multi' : 'once';
    const nextTotalSec = Math.max(0, patch.minutes * 60);
    updateState((prev) => ({
      ...prev,
      timer:
        prev.timer && prev.timer.taskId === id && prev.timer.totalSec !== nextTotalSec
          ? null
          : prev.timer,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, ...patch, minIntervalMinutes, repeatMode, coins } : t
      )
    }));
    SoundFX.ding();
    pushToast('指令已更新', 'ok');
    // 改完时间或星期后立刻校验：当前指令若不在时段内则暂存换班
    setTimeout(ensureCurrent, 0);
  };

  const handleReroll = () => {
    const now = new Date();
    const today = todayStr(now);
    const used = state.rerollDate === today ? state.rerollCount : 0;
    if (used >= CONFIG.rerollMax) {
      pushToast(`今日换签已达上限（${CONFIG.rerollMax}/${CONFIG.rerollMax}）`, 'warn');
      return;
    }
    const candidateId = pickNextTask(state.tasks, state.currentTaskId, now);
    if (!candidateId) {
      pushToast('当前时间没有别的指令可换', 'warn');
      return;
    }
    const cost = rerollCost(used);
    updateState((prev) => {
      const checkNow = new Date();
      const prevToday = todayStr(checkNow);
      const prevUsed = prev.rerollDate === prevToday ? prev.rerollCount : 0;
      if (prevUsed >= CONFIG.rerollMax) return prev;
      const nextId = pickNextTask(prev.tasks, prev.currentTaskId, checkNow);
      if (!nextId) return prev;
      const stepCost = rerollCost(prevUsed);
      return {
        ...prev,
        coins: round2(prev.coins - stepCost),
        deferredTaskIds: prev.deferredTaskIds.filter((tid) => tid !== nextId),
        currentTaskId: nextId,
        directiveSeq: prev.directiveSeq + 1,
        timer: null,
        rerollDate: prevToday,
        rerollCount: prevUsed + 1,
        rerollLockedId: null,
        ledger:
          stepCost > 0
            ? [...prev.ledger, { id: Date.now(), title: '换一条指令', amount: -stepCost, at: nowStamp() }]
            : prev.ledger
      };
    });
    SoundFX.ding();
    pushToast(cost > 0 ? `已换一条，扣 ¥${cost}` : '已免费换一条', 'ok');
  };

  const handleDeleteTask = (id: number) => {
    if (state.tasks.length <= 1) {
      pushToast('指令池至少保留 1 条指令', 'warn');
      return;
    }
    updateState((prev) => {
      const remaining = prev.tasks.filter((t) => t.id !== id);
      const nextDeferred = prev.deferredTaskIds.filter((tid) => tid !== id);
      if (prev.currentTaskId !== id) {
        return { ...prev, tasks: remaining, deferredTaskIds: nextDeferred };
      }
      const now = new Date();
      const restoredId =
        nextDeferred.find((tid) => {
          const candidate = remaining.find((t) => t.id === tid);
          return !!candidate && isTaskEligible(candidate, now);
        }) ?? 0;
      const finalDeferred = restoredId
        ? nextDeferred.filter((tid) => tid !== restoredId)
        : nextDeferred;
      const nextId = restoredId || pickNextTask(remaining, 0, now);
      return {
        ...prev,
        tasks: remaining,
        deferredTaskIds: finalDeferred,
        currentTaskId: nextId,
        timer: null
      };
    });
    pushToast('指令已移除', 'info');
  };

  const handleAddMistake = (title: string, cost: number) => {
    const newId = Math.max(1, state.mistakes.reduce((m, item) => Math.max(m, item.id), 0)) + 1;
    updateState((prev) => ({
      ...prev,
      mistakesTouched: true,
      mistakes: [{ id: newId, title, cost, todayDate: todayStr(), todayCount: 0, totalCount: 0 }, ...prev.mistakes]
    }));
    SoundFX.ding();
    pushToast('已添加违纪项', 'ok');
  };

  const handleEditMistake = (id: number, title: string, cost: number) => {
    updateState((prev) => ({
      ...prev,
      mistakesTouched: true,
      mistakes: prev.mistakes.map((m) => (m.id === id ? { ...m, title, cost } : m))
    }));
    SoundFX.ding();
    pushToast('已更新', 'ok');
  };

  const handleDeleteMistake = (id: number) => {
    updateState((prev) => ({
      ...prev,
      mistakesTouched: true,
      mistakes: prev.mistakes.filter((m) => m.id !== id)
    }));
    pushToast('已删除', 'info');
  };

  const handleTriggerMistake = (id: number) => {
    const target = state.mistakes.find((m) => m.id === id);
    if (!target) return;
    const entryId = Date.now();
    const today = todayStr();
    const at = nowStamp();
    const hadStreak = state.streak > 0;
    updateState((prev) => ({
      ...prev,
      mistakesTouched: true,
      streak: 0,
      coins: round2(prev.coins - target.cost),
      ledger: [...prev.ledger, { id: entryId, title: target.title, amount: -target.cost, at }],
      mistakes: prev.mistakes.map((m) =>
        m.id === id
          ? {
              ...m,
              todayDate: today,
              todayCount: (m.todayDate === today ? m.todayCount || 0 : 0) + 1,
              totalCount: (m.totalCount || 0) + 1
            }
          : m
      )
    }));
    SoundFX.ding();
    pushToast(hadStreak ? `已扣 ¥${target.cost}（${target.title}），连胜已归零` : `已扣 ¥${target.cost}（${target.title}）`, 'warn');
  };

  const handleEditLedger = (id: number, title: string, amount: number) => {
    const target = state.ledger.find((e) => e.id === id);
    if (!target) return;
    const diff = amount - target.amount;
    updateState((prev) => ({
      ...prev,
      coins: round2(prev.coins + diff),
      ledger: prev.ledger.map((e) => (e.id === id ? { ...e, title, amount } : e))
    }));
    SoundFX.ding();
    pushToast('账目已更新', 'ok');
  };

  const handleDeleteLedger = (id: number) => {
    const target = state.ledger.find((e) => e.id === id);
    if (!target) return;
    updateState((prev) => ({
      ...prev,
      coins: round2(prev.coins - target.amount),
      ledger: prev.ledger.filter((e) => e.id !== id)
    }));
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
