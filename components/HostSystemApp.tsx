'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CONFIG,
  PENALTY_POOL,
  createDefaultState,
  loadHostState,
  saveHostState,
  type HostState,
  type RewardItem,
  type StyleTheme,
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

  const currentTask =
    state.tasks.find((t) => t.id === state.currentTaskId) || state.tasks[0];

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

  const pickNextTaskId = (tasks: TaskItem[], currentId: number): number => {
    const others = tasks.filter((t) => t.id !== currentId);
    const pool = others.length ? others : tasks;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    return picked ? picked.id : currentId;
  };

  const handleCompleteCurrentTask = () => {
    if (!currentTask) return;
    updateState((prev) => ({
      ...prev,
      coins: prev.coins + currentTask.coins,
      syncRate: Math.min(100, prev.syncRate + 5),
      completed: prev.completed + 1,
      streak: prev.streak + 1,
      tasks: prev.tasks.map((t) =>
        t.id === currentTask.id ? { ...t, completedCount: (t.completedCount || 0) + 1 } : t
      )
    }));
    SoundFX.levelUp();
    setCompletedTask(currentTask);
  };

  const handleConfirmNextDirective = () => {
    setCompletedTask(null);
    updateState((prev) => ({
      ...prev,
      currentTaskId: pickNextTaskId(prev.tasks, prev.currentTaskId),
      directiveSeq: prev.directiveSeq + 1
    }));
    SoundFX.ding();
  };

  const handleSkipTask = () => {
    const penalty = PENALTY_POOL[Math.floor(Math.random() * PENALTY_POOL.length)];
    updateState((prev) => ({
      ...prev,
      syncRate: Math.max(0, prev.syncRate - CONFIG.skipPenaltySync),
      streak: 0,
      pendingPenalty: penalty
    }));
    pushToast(`已跳过指令，同步率 -${CONFIG.skipPenaltySync}%`, 'warn');
  };

  const handleClearPenalty = () => {
    updateState((prev) => ({
      ...prev,
      pendingPenalty: null,
      syncRate: Math.min(100, prev.syncRate + 2),
      currentTaskId: pickNextTaskId(prev.tasks, prev.currentTaskId),
      directiveSeq: prev.directiveSeq + 1
    }));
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
  }) => {
    const newId = Math.max(100, state.tasks.reduce((m, t) => Math.max(m, t.id), 0)) + 1;
    const newTask: TaskItem = {
      id: newId,
      title: payload.title,
      desc: payload.desc || '按指令认真执行，完成后自动抽下一条。',
      minutes: payload.minutes,
      coins: payload.coins,
      completedCount: 0
    };
    updateState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks]
    }));
    SoundFX.ding();
    pushToast('新指令已存入指令池', 'ok');
  };

  const handleEditTask = (
    id: number,
    patch: { title: string; desc: string; minutes: number; coins: number }
  ) => {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t))
    }));
    SoundFX.ding();
    pushToast('指令已更新', 'ok');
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
    updateState((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      rerollCount: nextCount,
      currentTaskId: pickNextTaskId(prev.tasks, prev.currentTaskId),
      directiveSeq: prev.directiveSeq + 1
    }));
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
      return {
        ...prev,
        tasks: remaining,
        currentTaskId: prev.currentTaskId === id ? remaining[0].id : prev.currentTaskId
      };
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
    if (!window.confirm('确认重置所有赏金、同步率与指令池为初始状态？')) return;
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

        {activeTab === 'directive' && currentTask && (
          <DirectiveTerminal
            state={state}
            task={currentTask}
            onComplete={handleCompleteCurrentTask}
            onSkip={handleSkipTask}
            onReroll={handleReroll}
            onClearPenalty={handleClearPenalty}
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
        syncRate={state.syncRate}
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

      <ToastContainer toasts={toasts} />
    </>
  );
}
