'use client';

import { useState, type FormEvent } from 'react';
import {
  ALL_SLOTS,
  slotsLabel,
  todayStr,
  type HostState,
  type Slot,
  type TaskItem
} from '@/lib/host-data';
import { StatsView } from '@/components/StatsView';
import { MistakeView } from '@/components/MistakeView';

export type ArchiveSubtab = 'tasks' | 'mistakes' | 'stats';

interface ArchiveViewProps {
  state: HostState;
  subtab: ArchiveSubtab;
  onChangeSubtab: (subtab: ArchiveSubtab) => void;
  onAddTask: (payload: {
    title: string;
    desc: string;
    minutes: number;
    coins: number;
    slots: Slot[];
  }) => void;
  onEditTask: (
    id: number,
    patch: { title: string; desc: string; minutes: number; coins: number; slots: Slot[] }
  ) => void;
  onDeleteTask: (id: number) => void;
  onTriggerMistake: (id: number) => void;
  onAddMistake: (title: string, cost: number) => void;
  onEditMistake: (id: number, title: string, cost: number) => void;
  onDeleteMistake: (id: number) => void;
  onEditLedger: (id: number, title: string, amount: number) => void;
  onDeleteLedger: (id: number) => void;
}

const SLOT_TEXT: Record<Slot, string> = {
  morning: '早 06–12',
  day: '下午 12–21',
  evening: '晚 21:30–23'
};

function toInt(raw: string, min: number, max: number, fallback: number): number {
  const n = parseInt(raw, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function SlotPicker({ value, onChange }: { value: Slot[]; onChange: (next: Slot[]) => void }) {
  const toggle = (slot: Slot) => {
    onChange(value.includes(slot) ? value.filter((s) => s !== slot) : [...value, slot]);
  };
  return (
    <div>
      <span className="text-[11px] text-text-muted block mb-1">执行时段（可多选）</span>
      <div className="grid grid-cols-3 gap-1.5">
        {ALL_SLOTS.map((slot) => {
          const on = value.includes(slot);
          return (
            <button
              key={slot}
              type="button"
              onClick={() => toggle(slot)}
              className={`py-2 px-1 rounded-lg text-[11px] font-bold border transition-colors ${
                on
                  ? 'border-primary bg-primary/15 text-glow'
                  : 'border-white/15 bg-black/65 text-text-muted hover:text-text-main'
              }`}
            >
              {on ? '✓ ' : ''}
              {SLOT_TEXT[slot]}
            </button>
          );
        })}
      </div>
      {value.length === 0 && <p className="text-[10px] text-rose-400 mt-1">至少勾选一个时段</p>}
    </div>
  );
}

export function ArchiveView({
  state,
  subtab,
  onChangeSubtab,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onTriggerMistake,
  onAddMistake,
  onEditMistake,
  onDeleteMistake,
  onEditLedger,
  onDeleteLedger
}: ArchiveViewProps) {
  const [managingTasks, setManagingTasks] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskMinutes, setTaskMinutes] = useState('15');
  const [taskCoins, setTaskCoins] = useState('20');
  const [taskSlots, setTaskSlots] = useState<Slot[]>([...ALL_SLOTS]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editMinutes, setEditMinutes] = useState('0');
  const [editCoins, setEditCoins] = useState('50');
  const [editSlots, setEditSlots] = useState<Slot[]>([...ALL_SLOTS]);

  const [showRewardForm, setShowRewardForm] = useState(false);
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardCost, setRewardCost] = useState('50');

  const startEdit = (task: TaskItem) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDesc(task.desc);
    setEditMinutes(String(task.minutes));
    setEditCoins(String(task.coins));
    setEditSlots(task.slots && task.slots.length ? [...task.slots] : [...ALL_SLOTS]);
  };

  const handleTaskSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = taskTitle.trim();
    if (!title || taskSlots.length === 0) return;
    onAddTask({
      title,
      desc: taskDesc.trim(),
      minutes: toInt(taskMinutes, 0, 180, 0),
      coins: toInt(taskCoins, 1, 5000, 1),
      slots: ALL_SLOTS.filter((s) => taskSlots.includes(s))
    });
    setTaskTitle('');
    setTaskDesc('');
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (editingId === null || !editTitle.trim() || editSlots.length === 0) return;
    onEditTask(editingId, {
      title: editTitle.trim(),
      desc: editDesc.trim(),
      minutes: toInt(editMinutes, 0, 180, 0),
      coins: toInt(editCoins, 1, 5000, 1),
      slots: ALL_SLOTS.filter((s) => editSlots.includes(s))
    });
    setEditingId(null);
  };


  return (
    <section className="space-y-3">
      {/* 子视图切换 */}
      <div className="grid grid-cols-3 gap-1.5 bg-black/50 p-1 rounded-xl border border-white/10">
        <button
          type="button"
          onClick={() => onChangeSubtab('tasks')}
          className={`min-h-[38px] py-2 rounded-lg text-xs transition-all ${
            subtab === 'tasks'
              ? 'font-black bg-primary text-[#07090e]'
              : 'font-bold text-text-sub hover:text-text-main'
          }`}
        >
          指令池 (<span className="font-hud tabular-hud">{state.tasks.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('mistakes')}
          className={`min-h-[38px] py-2 rounded-lg text-xs transition-all ${
            subtab === 'mistakes'
              ? 'font-black bg-primary text-[#07090e]'
              : 'font-bold text-text-sub hover:text-text-main'
          }`}
        >
          违纪项 (<span className="font-hud tabular-hud">{state.mistakes.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('stats')}
          className={`min-h-[38px] py-2 rounded-lg text-xs transition-all ${
            subtab === 'stats'
              ? 'font-black bg-primary text-[#07090e]'
              : 'font-bold text-text-sub hover:text-text-main'
          }`}
        >
          周月报
        </button>
      </div>

      {subtab === 'stats' ? (
        <StatsView
          state={state}
          onEditLedger={onEditLedger}
          onDeleteLedger={onDeleteLedger}
        />
      ) : subtab === 'mistakes' ? (
        <MistakeView
          mistakes={state.mistakes}
          onTrigger={onTriggerMistake}
          onAdd={onAddMistake}
          onEdit={onEditMistake}
          onDelete={onDeleteMistake}
        />
      ) : (
        <div className="hud-frame-wrap">
          <div className="hud-frame-body p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-glow">指令池</h2>
              <button
                type="button"
                onClick={() => {
                  setManagingTasks((p) => !p);
                  setEditingId(null);
                }}
                className={`btn-hud-ghost px-3 py-1.5 text-xs font-bold shrink-0 ${
                  managingTasks ? 'border-primary text-glow' : ''
                }`}
              >
                {managingTasks ? '完成' : '管理'}
              </button>
            </div>

            <div className="space-y-2">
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
                          <span className="text-[11px] px-1.5 py-0.5 rounded border border-white/15 bg-white/5 text-text-sub">
                            {slotsLabel(task.slots && task.slots.length ? task.slots : ALL_SLOTS)}
                          </span>
                          <span className="text-[11px] px-1.5 py-0.5 rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-300 font-hud tabular-hud">
                            ¥{task.coins}
                          </span>
                          {isCurrent && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/55 text-emerald-300 font-bold">
                              当前指令
                            </span>
                          )}
                          {task.doneDate === todayStr() && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-300">
                              今日已完成
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-text-main leading-snug line-clamp-2">
                          {task.title}
                        </div>
                        <div className="text-[11px] text-text-muted mt-1 font-hud tabular-hud">
                          完成 {task.completedCount || 0} 次
                        </div>
                      </div>

                      {managingTasks && (
                        <div className="shrink-0 flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              editingId === task.id ? setEditingId(null) : startEdit(task)
                            }
                            className="btn-hud-ghost min-h-[30px] px-2.5 py-1 text-[11px]"
                          >
                            {editingId === task.id ? '收起' : '编辑'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            className="min-h-[30px] px-2.5 py-1 text-[11px] rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20 transition-colors"
                          >
                            删除
                          </button>
                        </div>
                      )}
                    </div>

                    {managingTasks && editingId === task.id && (
                      <form
                        onSubmit={handleEditSubmit}
                        className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2"
                      >
                        <input
                          type="text"
                          required
                          maxLength={36}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                        />
                        <input
                          type="text"
                          maxLength={80}
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="具体要求（选填）"
                          className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="text-[10px] text-text-muted block mb-1">计时分钟</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={180}
                              value={editMinutes}
                              onChange={(e) => setEditMinutes(e.target.value)}
                              placeholder="0"
                              className="w-full bg-black/65 border border-white/15 rounded-lg px-2 py-1.5 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] text-text-muted block mb-1">赏金（元）</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={5000}
                              value={editCoins}
                              onChange={(e) => setEditCoins(e.target.value)}
                              placeholder="1"
                              className="w-full bg-black/65 border border-white/15 rounded-lg px-2 py-1.5 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                            />
                          </label>
                        </div>
                        <SlotPicker value={editSlots} onChange={setEditSlots} />
                        <button
                          type="submit"
                          disabled={editSlots.length === 0}
                          className={`btn-hud-primary w-full py-2 text-xs font-black ${
                            editSlots.length === 0 ? 'opacity-40 cursor-not-allowed' : ''
                          }`}
                        >
                          保存
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>

            {managingTasks && (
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
                  placeholder="新增指令名称"
                  className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="具体要求（选填）"
                  className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-text-muted block mb-1">计时分钟（0=不计时）</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={180}
                      value={taskMinutes}
                      onChange={(e) => setTaskMinutes(e.target.value)}
                      placeholder="0"
                      className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-text-muted block mb-1">赏金（元）</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={5000}
                      value={taskCoins}
                      onChange={(e) => setTaskCoins(e.target.value)}
                      placeholder="1"
                      className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                    />
                  </label>
                </div>
                <SlotPicker value={taskSlots} onChange={setTaskSlots} />
                <button
                  type="submit"
                  disabled={taskSlots.length === 0}
                  className={`btn-hud-primary w-full py-2 text-xs ${
                    taskSlots.length === 0 ? 'opacity-40 cursor-not-allowed' : ''
                  }`}
                >
                  ＋ 添加指令
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
