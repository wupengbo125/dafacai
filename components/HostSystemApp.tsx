'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CONFIG,
  createDefaultState,
  normalizeHostState,
  addLedgerEntry,
  addMistake,
  addTask,
  completeCurrentDirective,
  confirmNextDirective,
  deleteLedgerEntry,
  deleteMistake,
  deleteTask,
  detectUnlockedRewards,
  editLedgerEntry,
  editMistake,
  editTask,
  enforceEligibility,
  ensureCurrentDirective,
  formatCompactAmount,
  getWealthRank,
  getSoundOption,
  getSpiritOption,
  getThemeOption,
  isSoundUnlocked,
  isSpiritUnlocked,
  isSystemMistake,
  isThemeUnlocked,
  mergeUnlockRewards,
  cancelQueueJump,
  importPublicTask,
  jumpQueueTask,
  rerollDirective,
  toggleTaskPublic,
  settleInactiveDays,
  dateKeyCN,
  todayStr,
  triggerMistake,
  type HostState,
  type PublicTaskRecord,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type TaskInput,
  type TaskItem,
  type TaskMedia,
  type ThemeMode,
  type UnlockRewardPayload
} from '@/lib/host-data';
import { applyAppearance } from '@/lib/appearance';
import { apiBindCredentials, apiFetchPublicTasks, apiResetApiToken, apiUploadMedia, type SyncStatus } from '@/lib/cloud-sync';
import {
  createBrowserSyncPorts,
  createSyncCoordinator,
  type SyncCoordinator
} from '@/lib/sync-coordinator';
import { SoundFX } from '@/lib/sound';
import { BackgroundLayers } from '@/components/BackgroundLayers';
import { AuthScreen } from '@/components/AuthScreen';
import { TopBar } from '@/components/TopBar';
import { BottomNav, type TabKey } from '@/components/BottomNav';
import { DirectiveTerminal } from '@/components/DirectiveTerminal';
import type { CompanionMood } from '@/components/SpiritCompanion';
import { TaskPoolView, type TaskVisibilityFilter } from '@/components/TaskPoolView';
import { MineView } from '@/components/MineView';
import { BottomSheet } from '@/components/BottomSheet';
import { IconChevronLeft } from '@/components/Icons';
import { MistakeView } from '@/components/MistakeView';
import { StatsView } from '@/components/StatsView';
import {
  BootModal,
  CompleteModal,
  ManualEntryModal,
  ToastContainer,
  type ToastItem
} from '@/components/Modals';
import { SettingsModal, type SettingsGroup } from '@/components/SettingsModal';
import { UnlockRewardModal } from '@/components/UnlockRewardModal';

export function HostSystemApp() {
  const [state, setState] = useState<HostState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUsername, setAuthUsername] = useState<string | null>(null);
  const [syncReady, setSyncReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [activeTab, setActiveTab] = useState<TabKey>('directive');
  // 「我的」两级结构：个人中心（身份+资产入口）/ 指令管理子页（完整列表）
  const [mineView, setMineView] = useState<
    { page: 'home' } | { page: 'tasks'; filter: TaskVisibilityFilter }
  >({ page: 'home' });
  const openMineTasks = (filter: TaskVisibilityFilter) => {
    setMineView({ page: 'tasks', filter });
    SoundFX.ding();
  };
  const backToMineHome = () => {
    setMineView({ page: 'home' });
    SoundFX.ding();
  };
  const [mistakesOpen, setMistakesOpen] = useState(false);
  const [publicTasks, setPublicTasks] = useState<PublicTaskRecord[]>([]);
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicError, setPublicError] = useState<string | null>(null);
  const [bootOpen, setBootOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsGroup, setSettingsGroup] = useState<SettingsGroup | null>(null);
  const openCounter = (group: SettingsGroup | null) => {
    setSettingsGroup(group);
    setSettingsOpen(true);
    SoundFX.ding();
  };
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
  const [pendingConfirm, setPendingConfirm] = useState<{
    message: string;
    action: () => void;
  } | null>(null);
  const toastSeq = useRef(0);
  const latestStateRef = useRef<HostState>(state);
  const syncRef = useRef<SyncCoordinator | null>(null);
  const completedTaskRef = useRef<TaskItem | null>(null);
  completedTaskRef.current = completedTask;

  const pushToast = useCallback((msg: string, type: ToastItem['type'] = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, msg, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2200);
  }, []);

  // PWA：注册 service worker 并在回到前台时检查更新（Space 预览版无此段）。
  useEffect(() => {
    if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
    let registration: ServiceWorkerRegistration | null = null;
    let lastUpdateCheck = Date.now();
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
      })
      .catch(() => {});
    const onVisibility = () => {
      if (document.visibilityState !== 'visible' || !registration) return;
      const now = Date.now();
      if (now - lastUpdateCheck < 5 * 60 * 1000) return;
      lastUpdateCheck = now;
      registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const coordinator = createSyncCoordinator(
      createBrowserSyncPorts(),
      {
        onStateApplied: (next, meta) => {
          latestStateRef.current = next;
          SoundFX.enabled = next.sound !== false;
          SoundFX.theme = next.soundTheme;
          applyAppearance(next.themeMode, next.style);
          setState(next);
          if (meta.source === 'pull' && (meta.addedLedger ?? 0) > 0) {
            const delta = meta.coinsDelta ?? 0;
            pushToast(
              `云端同步：新增 ${meta.addedLedger} 笔账目（${delta >= 0 ? '+' : '-'}¥${Math.abs(delta)}）`,
              delta >= 0 ? 'ok' : 'warn'
            );
          }
        },
        onAuthChange: (info) => {
          setAuthToken(info.token);
          setAuthUsername(info.username);
          setAuthChecked(info.authChecked);
          setHydrated(info.hydrated);
          setSyncReady(info.syncReady);
        },
        onSyncStatus: (status) => setSyncStatus(status),
        onBootPrompt: (open) => setBootOpen(open),
        onUnauthorized: (msg) => pushToast(msg, 'warn')
      },
      latestStateRef.current
    );
    syncRef.current = coordinator;

    const unlockAudio = () => SoundFX.unlock();
    document.addEventListener('pointerdown', unlockAudio, { passive: true });
    document.addEventListener('touchstart', unlockAudio, { passive: true });

    void coordinator.hydrate();

    return () => {
      coordinator.dispose();
      syncRef.current = null;
      document.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('touchstart', unlockAudio);
    };
  }, [pushToast]);

  const updateState = useCallback(
    (updater: (prev: HostState) => HostState) => {
      setState((prev) => {
        const rawNext = updater(prev);
        if (rawNext === prev) return prev;
        const { state: next, eligibility } = enforceEligibility(rawNext);
        const styleDowngradedFrom =
          eligibility.styleDowngradedFrom ??
          (next.coins < prev.coins &&
          next.style !== prev.style &&
          !isThemeUnlocked(prev.style, next.coins)
            ? prev.style
            : undefined);
        const soundDowngradedFrom =
          eligibility.soundDowngradedFrom ??
          (next.coins < prev.coins &&
          next.soundTheme !== prev.soundTheme &&
          !isSoundUnlocked(prev.soundTheme, next.coins)
            ? prev.soundTheme
            : undefined);
        const spiritDowngradedFrom =
          eligibility.spiritDowngradedFrom ??
          (next.coins < prev.coins &&
          prev.companion.spirit &&
          next.companion.spirit !== prev.companion.spirit &&
          !isSpiritUnlocked(prev.companion.spirit, next.coins)
            ? prev.companion.spirit
            : undefined);
        const spiritAutoUnlocked =
          eligibility.spiritAutoUnlocked ??
          (next.coins > prev.coins &&
          !prev.companion.spirit &&
          !prev.companion.hidden &&
          next.companion.spirit
            ? next.companion.spirit
            : undefined);

        if (styleDowngradedFrom) {
          applyAppearance(next.themeMode, next.style);
          const fromOpt = getThemeOption(styleDowngradedFrom);
          const nextOpt = getThemeOption(next.style);
          const msg = nextOpt.minCoins
            ? `余额跌破 ${fromOpt.tierTag}，皮肤已降级为「${nextOpt.label}」`
            : `余额跌破 ${fromOpt.tierTag}，专属皮肤已收回为「${nextOpt.label}」`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        }
        if (soundDowngradedFrom) {
          SoundFX.theme = next.soundTheme;
          const fromSound = getSoundOption(soundDowngradedFrom);
          const nextSound = getSoundOption(next.soundTheme);
          const msg = `余额跌破 ${fromSound.tierTag}，音效已降级为「${nextSound.label}」`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        }
        if (spiritDowngradedFrom) {
          const fromSpirit = getSpiritOption(spiritDowngradedFrom);
          const msg = next.companion.spirit
            ? `余额跌破 ${fromSpirit.tierTag}，灵兽已降级为「${getSpiritOption(next.companion.spirit).label}」`
            : `余额跌破 ${fromSpirit.tierTag}，「${fromSpirit.label}」已暂时离开`;
          window.setTimeout(() => pushToast(msg, 'warn'), 0);
        } else if (spiritAutoUnlocked) {
          const unlockedOpt = getSpiritOption(spiritAutoUnlocked);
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
        latestStateRef.current = next;
        syncRef.current?.notifyLocalChange(next);
        return next;
      });
    },
    [pushToast]
  );

  // 校验未做任务自动扣款，并校验当前指令是否仍在预设时间与星期内：仍在则保留；过点未完成则暂存并抽新指令，优先恢复到期老任务
  const ensureCurrent = useCallback(() => {
    let settledInfo: { penalizedDays: string[]; totalPenalty: number } | null = null;
    updateState((prev) => {
      const settled = settleInactiveDays(prev);
      if (settled.penalizedDays.length > 0) {
        settledInfo = {
          penalizedDays: settled.penalizedDays,
          totalPenalty: settled.totalPenalty
        };
      }
      return ensureCurrentDirective(settled.state, {
        holdEmpty: Boolean(completedTaskRef.current)
      });
    });
    window.setTimeout(() => {
      if (!settledInfo) return;
      const { penalizedDays, totalPenalty } = settledInfo;
      SoundFX.ding();
      pushToast(
        penalizedDays.length === 1
          ? `检测到 ${penalizedDays[0]} 未做任务，已自动扣除 ¥${totalPenalty}`
          : `检测到 ${penalizedDays.length} 天未做任务，已自动扣除 ¥${totalPenalty}`,
        'warn'
      );
    }, 0);
  }, [updateState, pushToast]);

  useEffect(() => {
    const onHide = () => {
      void syncRef.current?.flush(true);
    };
    const pullAndCheck = () => {
      if (!syncRef.current?.isSyncReady()) return;
      void syncRef.current.pullIfStale().finally(() => {
        ensureCurrent();
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        onHide();
        return;
      }
      pullAndCheck();
    };
    const onFocus = () => pullAndCheck();
    const onOnline = () => {
      void syncRef.current?.flushIfOnline();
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
  }, [ensureCurrent]);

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

    const incoming = detectUnlockedRewards(prev, next);
    if (!incoming) return;
    setPendingUnlock((cur) => mergeUnlockRewards(cur, incoming));
  }, [hydrated, authToken, syncReady, state.coins]);

  const handleCompleteCurrentTask = () => {
    const result = completeCurrentDirective(latestStateRef.current);
    if (!result) return;
    updateState((prev) => completeCurrentDirective(prev)?.state ?? prev);
    SoundFX.claimReward();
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
    if (amount > 0) {
      SoundFX.claimReward();
    } else {
      SoundFX.ding();
    }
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
    setTimeout(() => {
      ensureCurrent();
      void syncRef.current?.flush(false);
    }, 0);
  };

  const handleUploadMedia = useCallback(
    async (file: File): Promise<{ ok: boolean; media?: TaskMedia; error?: string }> => {
      if (!authToken) return { ok: false, error: '请先登录' };
      const res = await apiUploadMedia(authToken, file);
      if (res.ok && res.url && res.kind) {
        return { ok: true, media: { url: res.url, kind: res.kind } };
      }
      return { ok: false, error: res.error || '上传失败' };
    },
    [authToken]
  );

  const handleJumpQueue = (id: number) => {
    if (completedTaskRef.current) return;
    const cur = latestStateRef.current;
    const target = cur.tasks.find((t) => t.id === id);
    if (!target || target.id === cur.currentTaskId) return;
    const wasDeferred = cur.deferredTaskIds.includes(id);
    const hadCurrent = cur.currentTaskId > 0 && cur.manualTaskId !== cur.currentTaskId;
    const hadActiveTimer = Boolean(cur.timer && cur.timer.taskId === cur.currentTaskId);
    updateState((prev) => jumpQueueTask(prev, id));
    setActiveTab('directive');
    SoundFX.ding();
    pushToast(
      wasDeferred
        ? `已切回：${target.title}`
        : hadCurrent
          ? hadActiveTimer
            ? `已插队：${target.title}（原任务计时已重置并暂存）`
            : `已插队：${target.title}（原任务已暂存）`
          : `已插队：${target.title}`,
      'ok'
    );
  };

  const handleCancelQueueJump = () => {
    const cur = latestStateRef.current;
    const hadDeferred = cur.deferredTaskIds.length > 0;
    updateState((prev) => cancelQueueJump(prev));
    SoundFX.ding();
    pushToast(hadDeferred ? '已退回原任务' : '已结束插队', 'info');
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
    setTimeout(() => void syncRef.current?.flush(false), 0);
  };

  const handleRefreshPublicTasks = useCallback(async () => {
    setPublicLoading(true);
    setPublicError(null);
    try {
      await syncRef.current?.flush(false);
      const res = await apiFetchPublicTasks(authToken);
      if (res.ok && res.tasks) {
        setPublicTasks(res.tasks);
      } else {
        setPublicError(res.error || '拉取公开指令失败');
      }
    } finally {
      setPublicLoading(false);
    }
    void syncRef.current?.pullIfStale();
  }, [authToken]);

  const handleTogglePublic = (id: number) => {
    const cur = latestStateRef.current;
    const target = cur.tasks.find((t) => t.id === id);
    if (!target || target.sourcePublicId) return;
    const willBePublic = !target.isPublic;
    updateState((prev) => toggleTaskPublic(prev, id).state);
    SoundFX.ding();
    pushToast(willBePublic ? '已公开，去发现页可见' : '已私有，发现页已撤下', 'ok');
    setTimeout(() => void syncRef.current?.flush(false), 0);
  };

  const handleTogglePin = (id: number) => {
    const cur = latestStateRef.current;
    const target = cur.tasks.find((t) => t.id === id);
    if (!target) return;
    if (!target.pinned && cur.tasks.filter((t) => t.pinned).length >= 4) {
      pushToast('置顶最多 4 条，先取消一条再置顶', 'warn');
      return;
    }
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t))
    }));
    SoundFX.ding();
    pushToast(target.pinned ? '已取消置顶' : '已置顶', 'ok');
  };

  const handleImportPublicTask = (record: PublicTaskRecord) => {
    const preview = importPublicTask(latestStateRef.current, record);
    if (!preview.ok) {
      pushToast(
        'reason' in preview && preview.reason === 'is_own_task' ? '自己的' : '已在池中',
        'info'
      );
      return;
    }
    updateState((prev) => {
      const res = importPublicTask(prev, record);
      return res.ok ? res.state : prev;
    });
    SoundFX.ding();
    pushToast('已导入', 'ok');
    setTimeout(() => {
      ensureCurrent();
      void syncRef.current?.flush(false);
    }, 0);
  };

  const handleAddMistake = (title: string, cost: number) => {
    updateState((prev) => addMistake(prev, { title, cost }));
    SoundFX.ding();
    pushToast('已添加违纪项', 'ok');
  };

  const handleEditMistake = (id: number, title: string, cost: number) => {
    const target = state.mistakes.find((m) => m.id === id);
    if (!target || isSystemMistake(target)) return;
    updateState((prev) => editMistake(prev, id, { title, cost }));
    SoundFX.ding();
    pushToast('已更新', 'ok');
  };

  const handleDeleteMistake = (id: number) => {
    const target = state.mistakes.find((m) => m.id === id);
    if (!target || isSystemMistake(target)) return;
    updateState((prev) => deleteMistake(prev, id));
    pushToast('已删除', 'info');
  };

  const handleTriggerMistake = (id: number) => {
    const target = state.mistakes.find((m) => m.id === id);
    if (!target || isSystemMistake(target)) return;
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

  const handleRegister = async (username: string, password: string): Promise<string | null> => {
    const err = await (syncRef.current?.register(username, password) ?? Promise.resolve('同步尚未就绪'));
    if (err) return err;
    SoundFX.levelUp();
    pushToast('开户成功，云端存档已开启', 'ok');
    return null;
  };

  const handleLogin = async (username: string, password: string): Promise<string | null> => {
    const err = await (syncRef.current?.login(username, password) ?? Promise.resolve('同步尚未就绪'));
    if (err) return err;
    SoundFX.levelUp();
    pushToast('登录成功，已同步云端进度', 'ok');
    return null;
  };

  const handleLoginLegacy = async (token: string): Promise<string | null> => {
    const err = await (syncRef.current?.loginLegacy(token) ?? Promise.resolve('同步尚未就绪'));
    if (err) return err;
    SoundFX.levelUp();
    pushToast('登录成功，可在设置里绑定用户名+密码', 'ok');
    return null;
  };

  const handleBindCredentials = async (
    username: string,
    password: string
  ): Promise<string | null> => {
    if (!authToken) return '请先登录';
    const res = await apiBindCredentials(authToken, username, password);
    if (!res.ok) return res.error || '绑定失败，请稍后重试';
    syncRef.current?.setUsername(res.username ?? username);
    SoundFX.levelUp();
    pushToast('已绑定，下次用用户名+密码登录', 'ok');
    return null;
  };

  const handleResetApiToken = async (): Promise<string | null> => {
    if (!authToken) return '请先登录';
    const res = await apiResetApiToken(authToken);
    if (!res.ok || !res.sessionToken) return res.error || '重置失败，请稍后重试';
    syncRef.current?.setSessionToken(res.sessionToken);
    SoundFX.ding();
    pushToast('API token 已重置，旧 token 已失效', 'ok');
    return null;
  };

  const handleLogout = async () => {
    await syncRef.current?.logout();
    setSettingsOpen(false);
    setMineView({ page: 'home' });
    setActiveTab('directive');
    pushToast('已切换账号', 'info');
  };

  const handleCopyToken = async () => {
    if (!authToken) return;
    try {
      await navigator.clipboard.writeText(authToken);
      SoundFX.ding();
      pushToast('API token 已复制', 'ok');
    } catch {
      pushToast('复制失败，请手动保存', 'warn');
    }
  };

  const handleCopyApiGuide = async () => {
    if (!authToken) return;
    const guide = [
      '大发财 · 宿主系统 AI 接入说明（Muse 本地版）：',
      `账号 API Token: ${authToken}`,
      '',
      '本版运行在 Muse 里，没有公网接口地址。把这段发给 Muse，',
      '它会用本 Space 的 actions 帮你记账，所有调用都要带上面的 Token：',
      '',
      '1) aiAddLedger { hostToken, entryTitle, entryAmount } 直接记账（负数扣款，正数加款）',
      '   例：entryTitle="骂AI", entryAmount=-20',
      '2) aiTriggerMistake { hostToken, mistakeTitle } 触发预设违纪项扣款，例：mistakeTitle="晚睡"',
      '3) aiUndoMistake { hostToken, mistakeTitle } 撤回最近一次指定违纪记录',
      '4) aiSummary { hostToken } 查询余额、汇总与近期账单',
      '5) aiListLedger { hostToken, ledgerPeriod, resultLimit } 查询账目流水',
      '6) aiDeleteLedger { hostToken, ledgerId } 撤销指定账目'
    ].join('\n');
    try {
      await navigator.clipboard.writeText(guide);
      SoundFX.ding();
      pushToast('AI 接入模板已复制', 'ok');
    } catch {
      pushToast('复制失败，请手动复制', 'warn');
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
        setPendingConfirm({
          message: '导入将整体覆盖当前进度与指令库，确认继续？',
          action: () => {
            const nextState = normalizeHostState(imported);
            applyAppearance(nextState.themeMode, nextState.style);
            updateState(() => nextState);
            setSettingsOpen(false);
            setActiveTab('directive');
            SoundFX.levelUp();
            pushToast('导入成功，已恢复并同步进度', 'ok');
          }
        });
      } catch {
        pushToast('文件不是合法 JSON，导入失败', 'warn');
      }
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    setPendingConfirm({
      message: '确认重置所有赏金与指令池为初始状态？',
      action: () => {
        const fresh = createDefaultState();
        applyAppearance(fresh.themeMode, fresh.style);
        updateState(() => fresh);
        setSettingsOpen(false);
        setActiveTab('directive');
        pushToast('系统已重置为初始状态', 'info');
      }
    });
  };

  if (!hydrated || !authChecked) {
    return <div className="min-h-[100dvh] bg-bg-base" />;
  }

  if (!authToken) {
    return (
      <>
        <BackgroundLayers />
        <AuthScreen onLogin={handleLogin} onRegister={handleRegister} onLoginLegacy={handleLoginLegacy} />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  return (
    <>
      <BackgroundLayers />

      <TopBar
        coins={state.coins}
        onOpenManualEntry={() => setDemeritOpen((v) => !v)}
        onOpenSettings={() => openCounter(null)}
      />

      <div className={activeTab === 'directive' ? 'app-shell app-shell-fixed' : 'app-shell'}>
        {activeTab === 'directive' && (
          <DirectiveTerminal
            hostName={state.name}
            completed={state.completed}
            todaySettledCount={state.ledger.filter((e) => e.amount > 0 && e.at.startsWith(dateKeyCN())).length}
            todayIncome={state.ledger.filter((e) => e.amount > 0 && e.at.startsWith(dateKeyCN())).reduce((sum, e) => sum + e.amount, 0)}
            streak={state.streak}
            directiveSeq={state.directiveSeq}
            timer={state.timer}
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
            isQueueJumped={Boolean(state.manualTaskId && state.manualTaskId === state.currentTaskId)}
            hasDeferredTask={state.deferredTaskIds.length > 0}
            onCancelQueueJump={handleCancelQueueJump}
            onTimerDone={handleTimerDone}
            onTimerChange={(timer) => updateState((prev) => ({ ...prev, timer }))}
          />
        )}

        {activeTab === 'discover' && (
          <section className="space-y-3">
            <div className="qz-page-head flex items-start gap-3">
              <span className="qz-seal qz-seal-sm" aria-hidden="true">寻</span>
              <div>
                <h2 className="qz-page-title">发现</h2>
                <p className="qz-page-sub">官方与宿主们公开的任务，带演示的一眼看懂，导入到我的指令即可被系统派发。</p>
              </div>
            </div>
            <TaskPoolView
              mode="public"
            tasks={state.tasks}
            ledger={state.ledger}
            currentTaskId={state.currentTaskId}
            deferredTaskIds={state.deferredTaskIds}
            publicTasks={publicTasks}
            publicLoading={publicLoading}
            publicError={publicError}
            onRefreshPublicTasks={() => void handleRefreshPublicTasks()}
            onTogglePublic={handleTogglePublic}
            onImportPublicTask={handleImportPublicTask}
            onUploadMedia={handleUploadMedia}
            onAddTask={handleAddTask}
            onEditTask={handleEditTask}
            onDeleteTask={handleDeleteTask}
            onJumpQueue={handleJumpQueue}
            onTogglePin={handleTogglePin}
            />
          </section>
        )}

        {activeTab === 'ledger' && (
          <section className="space-y-3">
            <div className="qz-page-head flex items-start gap-3">
              <span className="qz-seal qz-seal-sm" aria-hidden="true">账</span>
              <div>
                <h2 className="qz-page-title">账本</h2>
                <p className="qz-page-sub">赏金入账、违纪扣款，一笔一笔算清楚。</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => { setMistakesOpen(true); SoundFX.ding(); }}
                className="qz-entry-ticket"
              >
                <span className="qz-entry-seal is-red" aria-hidden="true">纪</span>
                <span className="flex-1 text-left min-w-0">
                  <span className="qz-counter-title block">违纪扣款</span>
                  <span className="block text-[11px] text-text-muted mt-0.5">
                    {state.mistakes.length} 项 · 点开记过
                  </span>
                </span>
                <span className="text-text-muted" aria-hidden="true">›</span>
              </button>
              <button
                type="button"
                onClick={() => setDemeritOpen(true)}
                className="qz-entry-ticket is-gold"
              >
                <span className="qz-entry-seal" aria-hidden="true">记</span>
                <span className="flex-1 text-left min-w-0">
                  <span className="qz-counter-title block">记一笔</span>
                  <span className="block text-[11px] opacity-70 mt-0.5">手动加钱 / 扣钱</span>
                </span>
                <span aria-hidden="true">›</span>
              </button>
            </div>
            <StatsView state={state} onEditLedger={handleEditLedger} onDeleteLedger={handleDeleteLedger} />
            {mistakesOpen && (
              <BottomSheet
                title="违纪扣款"
                subtitle="点一项记过扣款，长按管理"
                fullHeight
                onClose={() => setMistakesOpen(false)}
              >
                <MistakeView
                  mistakes={state.mistakes}
                  ledger={state.ledger}
                  onTrigger={handleTriggerMistake}
                  onAdd={handleAddMistake}
                  onEdit={handleEditMistake}
                  onDelete={handleDeleteMistake}
                />
              </BottomSheet>
            )}
          </section>
        )}

        {activeTab === 'mine' && (
          <>
            <MineView
              hostName={state.name}
              coins={state.coins}
              streak={state.streak}
              completed={state.completed}
              tasks={state.tasks}
              spirit={
                previewSpirit ??
                (state.companion.hidden ? null : state.companion.spirit || 'mycat')
              }
              styleTheme={previewStyle ?? state.style}
              soundEnabled={state.sound}
              soundTheme={state.soundTheme}
              syncStatus={syncStatus}
              username={authUsername}
              onOpenTasks={openMineTasks}
              onOpenSettings={openCounter}
              onLogout={() =>
                setPendingConfirm({
                  message: authUsername
                    ? `退出账号「${authUsername}」？数据都在云端，下次用用户名和密码登录即可。`
                    : '退出登录？老密钥账号下次用密钥登录，或先绑定用户名再退出。',
                  action: () => void handleLogout()
                })
              }
            />
            {mineView.page === 'tasks' && (
              <BottomSheet
                title="我的指令"
                subtitle={`共 ${state.tasks.length} 条 · 长按管理，左滑置顶，点插队立即接令`}
                fullHeight
                onClose={backToMineHome}
              >
              <TaskPoolView
                key={mineView.filter}
                mode="mine"
                initialVisibilityFilter={mineView.filter}
                tasks={state.tasks}
                ledger={state.ledger}
                currentTaskId={state.currentTaskId}
                deferredTaskIds={state.deferredTaskIds}
                publicTasks={publicTasks}
                publicLoading={publicLoading}
                publicError={publicError}
                onRefreshPublicTasks={() => void handleRefreshPublicTasks()}
                onTogglePublic={handleTogglePublic}
                onImportPublicTask={handleImportPublicTask}
                onUploadMedia={handleUploadMedia}
                onAddTask={handleAddTask}
                onEditTask={handleEditTask}
                onDeleteTask={handleDeleteTask}
                onJumpQueue={handleJumpQueue}
                onTogglePin={handleTogglePin}
                onGoDiscover={() => {
                  setMineView({ page: 'home' });
                  setActiveTab('discover');
                  void handleRefreshPublicTasks();
                }}
              />
              </BottomSheet>
            )}
          </>
        )}

        <BottomNav
          activeTab={activeTab}
          hasPenalty={false}
          onSwitchTab={(tab) => {
            setActiveTab(tab);
            // 点「我的」回到个人中心（从指令子页也能一键回首页）
            if (tab === 'mine') setMineView({ page: 'home' });
            if (tab === 'directive') ensureCurrent();
            if (tab !== 'directive') void syncRef.current?.pullIfStale();
            if (tab === 'discover') void handleRefreshPublicTasks();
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
          syncRef.current?.markBootedToday();
          setBootOpen(false);
          if (syncRef.current?.isSyncReady()) {
            updateState((prev) => ({ ...prev, booted: true, bootDate: todayStr() }));
          }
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
        onOpenSettings={() => openCounter(null)}
        onClose={() => setPendingUnlock(null)}
      />

      <SettingsModal
        open={settingsOpen}
        initialGroup={settingsGroup}
        profile={{
          hostName: state.name,
          coins: state.coins,
          themeMode: state.themeMode,
          styleTheme: state.style,
          previewStyle,
          soundEnabled: state.sound,
          soundTheme: state.soundTheme,
          spirit: state.companion.hidden ? null : (state.companion.spirit || 'mycat'),
          previewSpirit
        }}
        sync={{ authToken, syncStatus, username: authUsername }}
        actions={{
          onClose: () => {
            clearStylePreview();
            clearSpiritPreview();
            setSettingsOpen(false);
          },
          onSaveName: handleSaveName,
          onSetThemeMode: handleSetThemeMode,
          onSetStyle: handleSetStyle,
          onSetSoundTheme: handleSetSoundTheme,
          onSelectSpirit: handleSelectSpirit,
          onCopyToken: handleCopyToken,
          onBindCredentials: handleBindCredentials,
          onResetApiToken: handleResetApiToken,
          onCopyApiGuide: handleCopyApiGuide,
          onLogout: () =>
            setPendingConfirm({
              message: authUsername
                ? `退出账号「${authUsername}」？数据都在云端，下次用用户名和密码登录即可。`
                : '退出登录？老密钥账号下次用密钥登录，或先绑定用户名再退出。',
              action: () => void handleLogout()
            }),
          onExportData: handleExportData,
          onImportFile: handleImportFile,
          onResetAll: handleResetAll
        }}
      />

      {pendingConfirm && (
        <BottomSheet title="系统确认" onClose={() => setPendingConfirm(null)}>
          <div className="pb-2">
            <p className="text-sm text-text-main leading-relaxed">{pendingConfirm.message}</p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="flex-1 h-11 rounded-xl border border-line-strong bg-panel-sub text-sm text-text-sub active:scale-[0.98] transition"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingConfirm.action;
                  setPendingConfirm(null);
                  action();
                }}
                className="flex-1 h-11 rounded-xl bg-primary text-sm font-semibold text-btn-ink active:scale-[0.98] transition"
              >
                确认
              </button>
            </div>
          </div>
        </BottomSheet>
      )}

      <ToastContainer toasts={toasts} />
    </>
  );
}
