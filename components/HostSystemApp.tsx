'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CONFIG,
  DEMERIT_PRESETS,
  PENALTY_POOL,
  nowStamp,
  createDefaultState,
  loadHostState,
  saveHostState,
  ALL_SLOTS,
  pickNextTask,
  taskInWindow,
  todayStr,
  windowNow,
  type HostState,
  type RewardItem,
  type StyleTheme,
  type Slot,
  type TaskItem
} from '@/lib/host-data';
import { SoundFX } from '@/lib/sound';
import { BackgroundLayers } from '@/components/BackgroundLayers';
import { TopBar } from '@/components/TopBar';
import { BottomNav, type TabKey } from '@/components/BottomNav';
import { DirectiveTerminal } from '@/components/DirectiveTerminal';
import { ArchiveView, type ArchiveSubtab } from '@/components/ArchiveView';
import {
  BootModal,
  CompleteModal,
  DemeritModal,
  SettingsModal,
  ToastContainer,
  type ToastItem
} from '@/components/Modals';

export function HostSystemApp() {
  const [state, setState] = useState<HostState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('directive');
  const [archiveSubtab, setArchiveSubtab] = useState<ArchiveSubtab>('tasks');
  const [bootOpen, setBootOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [demeritOpen, setDemeritOpen] = useState(false);
  const [completedTask, setCompletedTask] = useState<TaskItem | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);

  const pushToast = useCallback((msg: string, type: ToastItem['type'] = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, msg, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2200);
  }, []);

  useEffect(() => {
    const loaded = loadHostState();
    setState(loaded);
    SoundFX.enabled = loaded.sound !== false;
    document.body.setAttribute('data-style', loaded.style);
    if (!loaded.booted) {
      setBootOpen(true);
    }
    setHydrated(true);

    const initAudio = () => SoundFX.init();
    document.addEventListener('click', initAudio, { once: true });
    return () => document.removeEventListener('click', initAudio);
  }, []);

  const updateState = useCallback((updater: (prev: HostState) => HostState) => {
    setState((prev) => {
      const next = updater(prev);
      saveHostState(next);
      return next;
    });
  }, []);

  const currentTask = state.tasks.find((t) => t.id === state.currentTaskId) || null;

  const handleSetStyle = (style: StyleTheme) => {
    document.body.setAttribute('data-style', style);
    updateState((prev) => ({ ...prev, style }));
    SoundFX.ding();
  };

  const handleToggleSound = () => {
    const nextEnabled = !state.sound;
    SoundFX.enabled = nextEnabled;
    updateState((prev) => ({ ...prev, sound: nextEnabled }));
    if (nextEnabled) SoundFX.ding();
  };

  // 时段守护：跨时段自动换班（未完成指令按时段存放，回来还是它）；无当前指令时补抽；
  // 当前指令不属于本时段（如新建/编辑时段后）也换班，未完成的那条存入它自己的时段
  const ensureCurrent = useCallback(() => {
    updateState((prev) => {
      const win = windowNow();
      const today = todayStr();
      const cur = prev.tasks.find((t) => t.id === prev.currentTaskId);

      // 23:00–06:00 不属于任何时段：不下发指令，未完成的收进它自己的时段
      if (!win) {
        if (!cur) return prev;
        const slots = cur.slots && cur.slots.length ? cur.slots : ALL_SLOTS;
        const pending = { ...prev.pending, [slots[0]]: cur.id };
        return { ...prev, pending, currentTaskId: 0 };
      }

      const belongs = (t: TaskItem | undefined | null) =>
        !!t && taskInWindow(t, win) && t.doneDate !== today;
      const restore = (pending: Record<string, number | null>) => {
        const savedId = pending[win];
        const saved = savedId != null ? prev.tasks.find((t) => t.id === savedId) : undefined;
        return belongs(saved) ? saved!.id : pickNextTask(prev.tasks, win, 0);
      };

      const windowChanged = prev.lastWindow !== win;
      const curMismatch = !!cur && !taskInWindow(cur, win);

      if (!windowChanged && !curMismatch && cur) return prev;

      const pending = { ...prev.pending };
      if (cur && cur.doneDate !== today) {
        // 存到它自己所属的时段（多时段则存第一个非当前时段，全时段则存原时段）
        const slots = cur.slots && cur.slots.length ? cur.slots : ALL_SLOTS;
        const home = slots.find((s) => s !== win) || slots[0];
        pending[home] = cur.id;
        if (pending[prev.lastWindow] === cur.id && prev.lastWindow !== home) {
          pending[prev.lastWindow] = null;
        }
      }
      const nextId = restore(pending);
      if (nextId === prev.currentTaskId && pending[win] === prev.pending[win] && !windowChanged) {
        return prev;
      }
      return {
        ...prev,
        pending,
        lastWindow: win,
        currentTaskId: nextId,
        directiveSeq: nextId && nextId !== prev.currentTaskId ? prev.directiveSeq + 1 : prev.directiveSeq
      };
    });
  }, [updateState]);

  // 当前是否处在某个时段内（23:00–06:00 不属于任何时段，只显示待机，不提时段）
  const [offSlot, setOffSlot] = useState(false);
  useEffect(() => {
    const sync = () => setOffSlot(windowNow() === null);
    sync();
    const t = window.setInterval(sync, 30000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    ensureCurrent();
    const timer = window.setInterval(ensureCurrent, 30000);
    const onFocus = () => ensureCurrent();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [hydrated, ensureCurrent]);

  const handleCompleteCurrentTask = () => {
    if (!currentTask) return;
    updateState((prev) => {
      const win = windowNow();
      const pending = { ...prev.pending };
      if (win && pending[win] === currentTask.id) pending[win] = null;
      return {
        ...prev,
        coins: prev.coins + currentTask.coins,
        completed: prev.completed + 1,
        streak: prev.streak + 1,
        pending,
        tasks: prev.tasks.map((t) =>
          t.id === currentTask.id
            ? { ...t, completedCount: (t.completedCount || 0) + 1, doneDate: todayStr() }
            : t
        )
      };
    });
    SoundFX.levelUp();
    setCompletedTask(currentTask);
  };

  const handleConfirmNextDirective = () => {
    setCompletedTask(null);
    updateState((prev) => {
      const win = windowNow();
      const nextId = pickNextTask(prev.tasks, win, prev.currentTaskId);
      const pending = win ? { ...prev.pending, [win]: nextId || null } : prev.pending;
      return {
        ...prev,
        pending,
        currentTaskId: nextId,
        directiveSeq: nextId ? prev.directiveSeq + 1 : prev.directiveSeq
      };
    });
    SoundFX.ding();
  };

  // 主动汇报违纪：记一笔过，直接扣赏金（可扣成负数，欠账）
  const handleAddDemerit = (title: string, cost: number) => {
    updateState((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      demerits: [{ id: Date.now(), title, cost, at: nowStamp() }, ...prev.demerits]
    }));
    setDemeritOpen(false);
    SoundFX.ding();
    pushToast(`已记过，扣除 ¥${cost}`, 'warn');
  };

  const handleSkipTask = () => {
    const penalty = PENALTY_POOL[Math.floor(Math.random() * PENALTY_POOL.length)];
    updateState((prev) => ({
      ...prev,
      streak: 0,
      pendingPenalty: penalty
    }));
    pushToast('已跳过指令，触发惩罚', 'warn');
  };

  const handleClearPenalty = () => {
    updateState((prev) => {
      const win = windowNow();
      const nextId = pickNextTask(prev.tasks, win, prev.currentTaskId);
      return {
        ...prev,
        pendingPenalty: null,
        pending: win ? { ...prev.pending, [win]: nextId || null } : prev.pending,
        currentTaskId: nextId,
        directiveSeq: nextId ? prev.directiveSeq + 1 : prev.directiveSeq
      };
    });
    SoundFX.ding();
    pushToast('惩罚已解除，新指令已下发', 'ok');
  };

  const handleTimerDone = useCallback(() => {
    SoundFX.levelUp();
    pushToast('倒计时结束，确认完成领取赏金', 'ok');
  }, [pushToast]);

  const handleAddTask = (payload: {
    title: string;
    desc: string;
    minutes: number;
    coins: number;
    slots: Slot[];
  }) => {
    const newId = Math.max(100, state.tasks.reduce((m, t) => Math.max(m, t.id), 0)) + 1;
    const newTask: TaskItem = {
      id: newId,
      title: payload.title,
      desc: payload.desc || '按指令认真执行，完成后自动抽下一条。',
      minutes: payload.minutes,
      coins: payload.coins,
      slots: payload.slots,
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
    patch: { title: string; desc: string; minutes: number; coins: number; slots: Slot[] }
  ) => {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t))
    }));
    SoundFX.ding();
    pushToast('指令已更新', 'ok');
    // 改完时段后立刻校验：当前指令若不再属于本时段，马上换班，不等 30 秒轮询
    setTimeout(ensureCurrent, 0);
  };

  const handleReroll = () => {
    if (state.pendingPenalty) {
      pushToast('惩罚未解除，先做完惩罚动作', 'warn');
      return;
    }
    if (state.rerollCount >= CONFIG.rerollMax) {
      pushToast('今日重抽次数已用尽', 'warn');
      return;
    }
    const cost = CONFIG.rerollCosts[state.rerollCount];
    if (state.coins < cost) {
      pushToast(`赏金不足，重抽需 ¥${cost}`, 'warn');
      return;
    }
    const nextCount = state.rerollCount + 1;
    updateState((prev) => {
      const win = windowNow();
      if (!win) return prev;
      const nextId = pickNextTask(prev.tasks, win, prev.currentTaskId);
      if (!nextId) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        rerollCount: nextCount,
        pending: { ...prev.pending, [win]: nextId },
        currentTaskId: nextId,
        directiveSeq: prev.directiveSeq + 1
      };
    });
    SoundFX.ding();
    const left = CONFIG.rerollMax - nextCount;
    pushToast(
      left > 0 ? `已重抽，花费 ¥${cost}，今日还剩 ${left} 次` : `已重抽，花费 ¥${cost}，今日次数用完`,
      'info'
    );
  };

  const handleDeleteTask = (id: number) => {
    if (state.tasks.length <= 1) {
      pushToast('指令池至少保留 1 条指令', 'warn');
      return;
    }
    updateState((prev) => {
      const remaining = prev.tasks.filter((t) => t.id !== id);
      const win = windowNow();
      const pending = { ...prev.pending };
      (Object.keys(pending) as (keyof typeof pending)[]).forEach((k) => {
        if (pending[k] === id) pending[k] = null;
      });
      const currentTaskId =
        prev.currentTaskId === id ? pickNextTask(remaining, win, 0) : prev.currentTaskId;
      return { ...prev, tasks: remaining, pending, currentTaskId };
    });
    pushToast('指令已移除', 'info');
  };

  const handleAddReward = (payload: { title: string; cost: number }) => {
    const newId = Math.max(10, state.rewards.reduce((m, r) => Math.max(m, r.id), 0)) + 1;
    const newReward: RewardItem = {
      id: newId,
      title: payload.title,
      cost: payload.cost,
      redeemedCount: 0
    };
    updateState((prev) => ({
      ...prev,
      rewards: [newReward, ...prev.rewards]
    }));
    SoundFX.ding();
    pushToast('新现实奖励已上架', 'ok');
  };

  const handleRedeemReward = (id: number) => {
    const item = state.rewards.find((r) => r.id === id);
    if (!item) return;
    if (state.coins < item.cost) {
      pushToast(`赏金不足，还差 ¥${item.cost - state.coins}`, 'warn');
      return;
    }
    updateState((prev) => ({
      ...prev,
      coins: prev.coins - item.cost,
      rewards: prev.rewards.map((r) =>
        r.id === id ? { ...r, redeemedCount: r.redeemedCount + 1 } : r
      )
    }));
    SoundFX.levelUp();
    pushToast(`已兑换「${item.title}」`, 'ok');
  };

  const handleDeleteReward = (id: number) => {
    updateState((prev) => ({
      ...prev,
      rewards: prev.rewards.filter((r) => r.id !== id)
    }));
    pushToast('奖励已下架', 'info');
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
        const base = createDefaultState();
        const nextState: HostState = {
          ...base,
          ...imported,
          style: imported.style === 'cyber' ? 'cyber' : 'gold',
          tasks: imported.tasks,
          rewards: Array.isArray(imported.rewards) ? imported.rewards : base.rewards
        };
        document.body.setAttribute('data-style', nextState.style);
        saveHostState(nextState);
        setState(nextState);
        setSettingsOpen(false);
        setActiveTab('directive');
        SoundFX.levelUp();
        pushToast('导入成功，已恢复本机进度', 'ok');
      } catch {
        pushToast('文件不是合法 JSON，导入失败', 'warn');
      }
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    if (!window.confirm('确认重置所有赏金与指令池为初始状态？')) return;
    const fresh = createDefaultState();
    document.body.setAttribute('data-style', fresh.style);
    saveHostState(fresh);
    setState(fresh);
    setSettingsOpen(false);
    setActiveTab('directive');
    pushToast('系统已重置为初始状态', 'info');
  };

  if (!hydrated) {
    return <div className="min-h-[100dvh] bg-bg-base" />;
  }

  return (
    <>
      <BackgroundLayers styleTheme={state.style} />

      <div className="app-shell">
        <TopBar
          styleTheme={state.style}
          soundEnabled={state.sound}
          coins={state.coins}
          onSetStyle={handleSetStyle}
          onOpenBoot={() => {
            setBootOpen(true);
            SoundFX.ding();
          }}
          onToggleSound={handleToggleSound}
        />

        {activeTab === 'directive' && !currentTask && !state.pendingPenalty && (
          <section className="hud-frame-wrap flex-1">
            <div className="hud-frame-body p-6 flex flex-col items-center justify-center text-center gap-3 min-h-[300px]">
              <div className="font-hud text-[11px] tracking-[0.2em] px-3 py-1 rounded-full bg-primary/15 border border-primary/50 text-glow">
                SYSTEM STANDBY
              </div>
              <h2 className="text-lg font-black text-glow">
                {offSlot ? '系统待机' : '本时段指令已全部完成'}
              </h2>
              <p className="text-xs text-text-muted leading-relaxed">
                {offSlot
                  ? '未完成的指令会留到它所属的时段，到点自动恢复。'
                  : '系统待机中。未完成的指令会留到它所属的时段，到点自动恢复；明日同一时段，做完的指令重新进池。'}
              </p>
              <button
                type="button"
                onClick={() => setDemeritOpen(true)}
                className="mt-1 px-4 py-2 rounded-lg text-xs font-bold border border-rose-400/35 text-rose-300 hover:bg-rose-500/10 transition-colors"
              >
                记过 · 主动汇报
              </button>
            </div>
          </section>
        )}

        {activeTab === 'directive' && (currentTask || state.pendingPenalty) && (
          <DirectiveTerminal
            state={state}
            task={currentTask}
            onComplete={handleCompleteCurrentTask}
            onSkip={handleSkipTask}
            onReroll={handleReroll}
            onClearPenalty={handleClearPenalty}
            onOpenDemerit={() => setDemeritOpen(true)}
            onTimerDone={handleTimerDone}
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
            onAddReward={handleAddReward}
            onRedeemReward={handleRedeemReward}
            onDeleteReward={handleDeleteReward}
            onOpenSettings={() => {
              setSettingsOpen(true);
              SoundFX.ding();
            }}
            onOpenDemerit={() => setDemeritOpen(true)}
          />
        )}

        <BottomNav
          activeTab={activeTab}
          hasPenalty={Boolean(state.pendingPenalty)}
          onSwitchTab={(tab) => {
            setActiveTab(tab);
            SoundFX.ding();
          }}
        />
      </div>

      <BootModal
        open={bootOpen}
        onEnter={() => {
          setBootOpen(false);
          updateState((prev) => ({ ...prev, booted: true }));
          SoundFX.ding();
          pushToast('宿主终端已就位，开始执行当前指令', 'ok');
        }}
      />

      <CompleteModal
        task={completedTask}
        streak={state.streak}
        onConfirmNext={handleConfirmNextDirective}
      />

      <SettingsModal
        open={settingsOpen}
        hostName={state.name}
        onClose={() => setSettingsOpen(false)}
        onSaveName={handleSaveName}
        onExportData={handleExportData}
        onImportFile={handleImportFile}
        onResetAll={handleResetAll}
      />

      <DemeritModal
        open={demeritOpen}
        presets={DEMERIT_PRESETS}
        onClose={() => setDemeritOpen(false)}
        onSubmit={handleAddDemerit}
      />

      <ToastContainer toasts={toasts} />
    </>
  );
}
