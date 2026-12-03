'use client';

import { useState, type FormEvent } from 'react';
import type { HostState } from '@/lib/host-data';

export type ArchiveSubtab = 'tasks' | 'rewards';

interface ArchiveViewProps {
  state: HostState;
  subtab: ArchiveSubtab;
  onChangeSubtab: (subtab: ArchiveSubtab) => void;
  onAddTask: (payload: { title: string; desc: string; minutes: number; coins: number }) => void;
  onLockTask: (id: number) => void;
  onDeleteTask: (id: number) => void;
  onAddReward: (payload: { title: string; cost: number }) => void;
  onRedeemReward: (id: number) => void;
  onDeleteReward: (id: number) => void;
  onOpenSettings: () => void;
}

export function ArchiveView({
  state,
  subtab,
  onChangeSubtab,
  onAddTask,
  onLockTask,
  onDeleteTask,
  onAddReward,
  onRedeemReward,
  onDeleteReward,
  onOpenSettings
}: ArchiveViewProps) {
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskMinutes, setTaskMinutes] = useState(15);
  const [taskCoins, setTaskCoins] = useState(20);

  const [showRewardForm, setShowRewardForm] = useState(false);
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardCost, setRewardCost] = useState(50);

  const handleTaskSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;
    onAddTask({
      title,
      desc: taskDesc.trim(),
      minutes: Math.max(0, Math.min(180, taskMinutes || 0)),
      coins: Math.max(1, Math.min(500, taskCoins || 10))
    });
    setTaskTitle('');
    setTaskDesc('');
    setShowTaskForm(false);
  };

  const handleRewardSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = rewardTitle.trim();
    if (!title) return;
    onAddReward({
      title,
      cost: Math.max(1, Math.min(9999, rewardCost || 50))
    });
    setRewardTitle('');
    setShowRewardForm(false);
  };

  return (
    <section className="space-y-3">
      {/* 子视图切换 */}
      <div className="grid grid-cols-2 gap-2 bg-black/50 p-1 rounded-xl border border-white/10">
        <button
          type="button"
          onClick={() => onChangeSubtab('tasks')}
          className={`min-h-[38px] py-2 rounded-lg text-xs transition-all ${
            subtab === 'tasks'
              ? 'font-black bg-primary text-[#07090e]'
              : 'font-bold text-text-sub hover:text-text-main'
          }`}
        >
          我的指令池 (<span className="font-hud tabular-hud">{state.tasks.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('rewards')}
          className={`min-h-[38px] py-2 rounded-lg text-xs transition-all ${
            subtab === 'rewards'
              ? 'font-black bg-primary text-[#07090e]'
              : 'font-bold text-text-sub hover:text-text-main'
          }`}
        >
          现实奖励店 (<span className="font-hud tabular-hud">{state.coins} 币</span>)
        </button>
      </div>

      {subtab === 'tasks' ? (
        <div className="hud-frame-wrap">
          <div className="hud-frame-body p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-glow">可重复指令库</h2>
                <p className="text-[11px] text-text-muted">全部由你主动录入，支持无限次循环抽签</p>
              </div>
              <button
                type="button"
                onClick={() => setShowTaskForm((p) => !p)}
                className="btn-hud-ghost px-3 py-1.5 text-xs font-bold shrink-0"
              >
                {showTaskForm ? '收起' : '＋ 新增指令'}
              </button>
            </div>

            {showTaskForm && (
              <form
                onSubmit={handleTaskSubmit}
                className="p-3 rounded-xl bg-black/50 border border-primary/40 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  maxLength={36}
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="指令名称（如：站桩 20 分钟 / 正念冥想）"
                  className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="具体要求或注意事项（选填）"
                  className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-text-muted block mb-1">计时分钟 (0=免计时)</span>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      value={taskMinutes}
                      onChange={(e) => setTaskMinutes(parseInt(e.target.value, 10) || 0)}
                      className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-text-muted block mb-1">完成奖励系统币</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={taskCoins}
                      onChange={(e) => setTaskCoins(parseInt(e.target.value, 10) || 10)}
                      className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                    />
                  </label>
                </div>
                <button type="submit" className="btn-hud-primary w-full py-2 text-xs">
                  写入可重复指令池
                </button>
              </form>
            )}

            <div className="space-y-2 max-h-[54vh] overflow-y-auto pr-1">
              {state.tasks.map((task) => {
                const isCurrent = task.id === state.currentTaskId;
                return (
                  <div key={task.id} className="hud-subcard p-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className="text-[11px] px-1.5 py-0.5 rounded border border-primary/35 bg-primary/10 text-glow font-hud tabular-hud">
                            {task.minutes > 0 ? `${task.minutes}m` : '即时'}
                          </span>
                          <span className="text-[11px] px-1.5 py-0.5 rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-300 font-hud tabular-hud">
                            +{task.coins} 币
                          </span>
                          {isCurrent && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/55 text-emerald-300 font-bold">
                              当前锁定
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-text-main leading-snug line-clamp-2">
                          {task.title}
                        </div>
                        <div className="text-[11px] text-text-muted mt-1 font-hud tabular-hud">
                          已循环执行 {task.completedCount || 0} 次
                        </div>
                      </div>

                      <div className="shrink-0 flex flex-col gap-1.5">
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() => onLockTask(task.id)}
                          className={`btn-hud-ghost min-h-[30px] px-2.5 py-1 text-[11px] ${
                            isCurrent ? 'opacity-40 cursor-default' : ''
                          }`}
                        >
                          锁定
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          className="min-h-[30px] px-2.5 py-1 text-[11px] rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20 transition-colors"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={onOpenSettings}
                className="btn-hud-ghost px-3 py-1.5 text-xs font-bold"
              >
                ⚙ 系统设置与备份
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="hud-frame-wrap">
          <div className="hud-frame-body p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-glow">现实奖励兑换商店</h2>
                <p className="text-[11px] text-text-muted">用自律赚取的系统币，无罪恶感兑换现实快乐</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRewardForm((p) => !p)}
                className="btn-hud-ghost px-3 py-1.5 text-xs font-bold shrink-0"
              >
                {showRewardForm ? '收起' : '＋ 新增奖励'}
              </button>
            </div>

            {showRewardForm && (
              <form
                onSubmit={handleRewardSubmit}
                className="p-3 rounded-xl bg-black/50 border border-primary/40 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  placeholder="现实奖励（如：打游戏 1 小时 / 吃顿火锅）"
                  className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                />
                <label className="block">
                  <span className="text-[11px] text-text-muted block mb-1">兑换所需系统币</span>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={rewardCost}
                    onChange={(e) => setRewardCost(parseInt(e.target.value, 10) || 50)}
                    className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                  />
                </label>
                <button type="submit" className="btn-hud-primary w-full py-2 text-xs">
                  上架到奖励商店
                </button>
              </form>
            )}

            <div className="space-y-2 max-h-[54vh] overflow-y-auto pr-1">
              {!state.rewards.length ? (
                <div className="text-center text-xs text-text-muted py-8">
                  暂无奖励项，点右上角添加你想兑换的现实奖励
                </div>
              ) : (
                state.rewards.map((item) => {
                  const canAfford = state.coins >= item.cost;
                  return (
                    <div key={item.id} className="hud-subcard p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-text-main truncate">{item.title}</div>
                        <div className="text-[11px] text-text-muted mt-1 font-hud tabular-hud">
                          需 <span className="text-glow font-bold">{item.cost}</span> 币 · 已兑换{' '}
                          {item.redeemedCount} 次
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRedeemReward(item.id)}
                          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-black transition-all ${
                            canAfford
                              ? 'bg-primary text-[#07090e] hover:brightness-105 active:scale-95'
                              : 'bg-white/5 border border-white/10 text-text-muted cursor-not-allowed'
                          }`}
                        >
                          兑换
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReward(item.id)}
                          className="min-h-[34px] px-2.5 py-1 text-[11px] rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20"
                        >
                          删
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
