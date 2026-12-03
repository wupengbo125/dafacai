'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CONFIG,
  createDefaultState,
  getLevelInfo,
  loadHostState,
  saveHostState,
  type HostGoal,
  type HostState,
  type StatKey,
  type StyleTheme,
  type TaskCategory,
  type TaskItem
} from '@/lib/host-data';
import { SoundFX } from '@/lib/sound';
import { BackgroundLayers } from '@/components/BackgroundLayers';
import { TopBar } from '@/components/TopBar';
import { BottomNav, type TabKey } from '@/components/BottomNav';
import { HostPanel } from '@/components/HostPanel';
import { DirectiveView } from '@/components/DirectiveView';
import { PoolAndLevelsView, type PoolSubtab } from '@/components/PoolAndLevelsView';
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
  const [activeTab, setActiveTab] = useState<TabKey>('host');
  const [poolSubtab, setPoolSubtab] = useState<PoolSubtab>('tasks');
  const [bootOpen, setBootOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completeModal, setCompleteModal] = useState<{ task: TaskItem; leveledUp: boolean } | null>(
    null
  );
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

  const handleSwitchTab = (tab: TabKey, sub?: PoolSubtab) => {
    setActiveTab(tab);
    if (sub) setPoolSubtab(sub);
    SoundFX.ding();
  };

  const handleSaveName = (name: string) => {
    updateState((prev) => ({ ...prev, name }));
    SoundFX.ding();
    pushToast('宿主称谓已更新', 'ok');
  };

  const handleGoalAdd = () => {
    const g = state.goal;
    if (!g || !g.title) {
      pushToast('请先在设置里填写主线目标', 'warn');
      return;
    }
    const step = g.step || 1;
    const nextValue = Math.max(0, (g.value || 0) + step);
    updateState((prev) => ({
      ...prev,
      goal: { ...prev.goal, value: nextValue }
    }));
    SoundFX.ding();
    pushToast(`已推进 ${step}${g.unit || ''}，当前 ${nextValue}`, 'ok');
  };

  const handleAllocatePoint = (key: StatKey) => {
    if (state.statPoints <= 0) {
      pushToast('暂无可用属性点，完成指令晋升后可获取', 'warn');
      return;
    }
    if (state.stats[key] >= CONFIG.maxStatPerDim) {
      pushToast('该维度已达上限', 'warn');
      return;
    }
    updateState((prev) => ({
      ...prev,
      statPoints: prev.statPoints - 1,
      stats: { ...prev.stats, [key]: prev.stats[key] + 1 },
      lifeScore: key === 'order' && prev.lifeScore < 100 ? prev.lifeScore + 2 : prev.lifeScore
    }));
    SoundFX.ding();
  };

  const handleCompleteCurrentTask = () => {
    if (!currentTask) return;
    const nextExp = state.exp + currentTask.exp;
    const info = getLevelInfo(nextExp);
    const leveledUp = info.cur.lv > state.level;

    updateState((prev) => ({
      ...prev,
      lifeScore:
        currentTask.cat === 'life' ? Math.min(100, prev.lifeScore + currentTask.days) : prev.lifeScore,
      exp: nextExp,
      completed: prev.completed + 1,
      directiveSeq: prev.directiveSeq + 1,
      level: info.cur.lv,
      statPoints: leveledUp
        ? prev.statPoints + CONFIG.pointsPerLevel * (info.cur.lv - prev.level)
        : prev.statPoints
    }));

    if (leveledUp) {
      SoundFX.levelUp();
    } else {
      SoundFX.ding();
    }

    setCompleteModal({ task: currentTask, leveledUp });
  };

  const handleRefreshSingleTask = (silent = false) => {
    const others = state.tasks.filter((t) => t.id !== state.currentTaskId);
    const pickFrom = others.length ? others : state.tasks;
    const next = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    if (!next) return;

    updateState((prev) => ({
      ...prev,
      currentTaskId: next.id,
      directiveSeq: prev.directiveSeq + 1
    }));
    if (!silent) {
      SoundFX.ding();
      pushToast('系统已刷新当前唯一指令', 'info');
    }
  };

  const handleConfirmNextDirective = () => {
    setCompleteModal(null);
    handleRefreshSingleTask(true);
  };

  const handleAddCustomTask = (payload: {
    title: string;
    desc: string;
    cat: TaskCategory;
    val: number;
  }) => {
    const newId = Math.max(30, state.tasks.reduce((m, t) => Math.max(m, t.id), 0)) + 1;
    const newTask: TaskItem = {
      id: newId,
      cat: payload.cat,
      title: payload.title,
      days: payload.val,
      exp: 15 + payload.val,
      desc: payload.desc || '按系统指令完成本项行动，闭环后再领取下一条。',
      prompt: '【叮！】宿主已自定义该项指令，系统已纳入调度序列。'
    };
    updateState((prev) => ({
      ...prev,
      tasks: [...prev.tasks, newTask]
    }));
    SoundFX.ding();
    pushToast('新任务已录入系统任务池', 'ok');
  };

  const handleLockTask = (id: number) => {
    if (state.currentTaskId === id) return;
    updateState((prev) => ({
      ...prev,
      currentTaskId: id,
      directiveSeq: prev.directiveSeq + 1
    }));
    SoundFX.ding();
    pushToast('已锁定该任务为当前唯一指令', 'ok');
  };

  const handleDeleteTask = (id: number) => {
    if (state.tasks.length <= 1) {
      pushToast('任务池至少保留 1 条指令', 'warn');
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
    pushToast('任务已从系统任务池移除', 'info');
  };

  const handleSaveGoal = (goal: HostGoal) => {
    updateState((prev) => ({ ...prev, goal }));
    setSettingsOpen(false);
    pushToast('主线目标已保存', 'ok');
  };

  const handleExportData = () => {
    const payload = {
      app: 'host_system',
      version: 1,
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
          pushToast('备份文件缺少任务数据，导入失败', 'warn');
          return;
        }
        if (!window.confirm('导入将整体覆盖当前进度与任务库，确认继续？')) return;
        const base = createDefaultState();
        const nextState: HostState = {
          ...base,
          ...imported,
          style: imported.style === 'cyber' ? 'cyber' : 'gold',
          stats: { ...base.stats, ...(imported.stats || {}) },
          goal: { ...base.goal, ...(imported.goal || {}) },
          tasks: imported.tasks
        };
        document.body.setAttribute('data-style', nextState.style);
        saveHostState(nextState);
        setState(nextState);
        setSettingsOpen(false);
        setActiveTab('host');
        SoundFX.levelUp();
        pushToast('导入成功，已整体覆盖本机进度', 'ok');
      } catch {
        pushToast('文件不是合法 JSON，导入失败', 'warn');
      }
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    const fresh = createDefaultState();
    document.body.setAttribute('data-style', fresh.style);
    saveHostState(fresh);
    setState(fresh);
    setSettingsOpen(false);
    pushToast('进度与任务库已重置为出厂状态', 'info');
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
          onSetStyle={handleSetStyle}
          onOpenBoot={() => {
            setBootOpen(true);
            SoundFX.ding();
          }}
          onToggleSound={handleToggleSound}
        />

        {activeTab === 'host' && (
          <HostPanel
            state={state}
            onSaveName={handleSaveName}
            onOpenLevels={() => handleSwitchTab('pool', 'levels')}
            onGoalAdd={handleGoalAdd}
            onOpenSettings={() => {
              setSettingsOpen(true);
              SoundFX.ding();
            }}
            onAllocatePoint={handleAllocatePoint}
          />
        )}

        {activeTab === 'directive' && currentTask && (
          <DirectiveView
            task={currentTask}
            directiveSeq={state.directiveSeq}
            onComplete={handleCompleteCurrentTask}
            onRefresh={() => handleRefreshSingleTask(false)}
          />
        )}

        {activeTab === 'pool' && (
          <PoolAndLevelsView
            state={state}
            subtab={poolSubtab}
            onChangeSubtab={setPoolSubtab}
            onAddCustomTask={handleAddCustomTask}
            onLockTask={handleLockTask}
            onDeleteTask={handleDeleteTask}
            onOpenSettings={() => {
              setSettingsOpen(true);
              SoundFX.ding();
            }}
          />
        )}

        <BottomNav activeTab={activeTab} onSwitchTab={(tab) => handleSwitchTab(tab)} />
      </div>

      <BootModal
        open={bootOpen}
        onEnter={() => {
          setBootOpen(false);
          updateState((prev) => ({ ...prev, booted: true }));
          SoundFX.ding();
          pushToast('宿主系统已接入，指令已就位', 'ok');
        }}
      />

      <CompleteModal
        task={completeModal?.task ?? null}
        completedCount={state.completed}
        leveledUp={completeModal?.leveledUp ?? false}
        onConfirmNext={handleConfirmNextDirective}
      />

      <SettingsModal
        open={settingsOpen}
        goal={state.goal}
        onClose={() => setSettingsOpen(false)}
        onSaveGoal={handleSaveGoal}
        onExportData={handleExportData}
        onImportFile={handleImportFile}
        onResetAll={handleResetAll}
      />

      <ToastContainer toasts={toasts} />
    </>
  );
}
