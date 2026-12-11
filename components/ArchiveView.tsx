'use client';

import { useState, type FormEvent } from 'react';
import {
  ALL_WEEKDAYS,
  WEEKDAY_OPTIONS,
  calcTaskReward,
  round2,
  timeRangeLabel,
  todayStr,
  weekdaysLabel,
  type HostState,
  type RepeatMode,
  type TaskItem
} from '@/lib/host-data';
import { StatsView } from '@/components/StatsView';
import { MistakeView } from '@/components/MistakeView';
import { IconPlus } from '@/components/Icons';

export type ArchiveSubtab = 'tasks' | 'mistakes' | 'stats';

export interface TaskFormPayload {
  title: string;
  desc: string;
  minutes: number;
  ratePerMin: number;
  startTime: string;
  endTime: string;
  weekdays: number[];
  repeatMode: RepeatMode;
}

interface ArchiveViewProps {
  state: HostState;
  subtab: ArchiveSubtab;
  onChangeSubtab: (subtab: ArchiveSubtab) => void;
  onAddTask: (payload: TaskFormPayload) => void;
  onEditTask: (id: number, patch: TaskFormPayload) => void;
  onDeleteTask: (id: number) => void;
  onTriggerMistake: (id: number) => void;
  onAddMistake: (title: string, cost: number) => void;
  onEditMistake: (id: number, title: string, cost: number) => void;
  onDeleteMistake: (id: number) => void;
  onEditLedger: (id: number, title: string, amount: number) => void;
  onDeleteLedger: (id: number) => void;
}

interface TaskDraft {
  title: string;
  desc: string;
  minutes: string;
  ratePerMin: string;
  startTime: string;
  endTime: string;
  weekdays: number[];
  repeatMode: RepeatMode;
}

function createInitialDraft(): TaskDraft {
  return {
    title: '',
    desc: '',
    minutes: '15',
    ratePerMin: '5',
    startTime: '08:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'once'
  };
}

function toInt(raw: string, min: number, max: number, fallback: number): number {
  const n = parseInt(raw, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function parseRate(raw: string): number {
  const n = parseFloat(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return round2(Math.min(1000, Math.max(0.01, n)));
}

function TaskFormFields({
  draft,
  onChange,
  titlePlaceholder
}: {
  draft: TaskDraft;
  onChange: (next: TaskDraft) => void;
  titlePlaceholder?: string;
}) {
  const mins = toInt(draft.minutes, 0, 300, 0);
  const rate = parseRate(draft.ratePerMin);
  const previewReward = rate > 0 ? calcTaskReward(rate, mins) : 0;

  const toggleDay = (day: number) => {
    const rawNext = draft.weekdays.includes(day)
      ? draft.weekdays.filter((d) => d !== day)
      : [...draft.weekdays, day];
    const ordered = WEEKDAY_OPTIONS.map((w) => w.day).filter((d) => rawNext.includes(d));
    onChange({ ...draft, weekdays: ordered });
  };

  return (
    <>
      <input
        type="text"
        required
        maxLength={36}
        value={draft.title}
        onChange={(e) => onChange({ ...draft, title: e.target.value })}
        placeholder={titlePlaceholder || '指令名称'}
        className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
      />
      <input
        type="text"
        maxLength={80}
        value={draft.desc}
        onChange={(e) => onChange({ ...draft, desc: e.target.value })}
        placeholder="具体要求（选填）"
        className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
      />

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs text-text-muted block mb-1">坚持时长（分钟）</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={300}
            value={draft.minutes}
            onChange={(e) => onChange({ ...draft, minutes: e.target.value })}
            placeholder="0"
            className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
          />
        </label>
        <label className="block">
          <span className="text-xs text-text-muted block mb-1">单价（元/分）</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min={0.01}
            max={1000}
            value={draft.ratePerMin}
            onChange={(e) => onChange({ ...draft, ratePerMin: e.target.value })}
            placeholder="5"
            className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
          />
        </label>
      </div>

      <div className="text-xs text-text-muted font-hud tabular-hud">
        {rate <= 0 ? (
          <span className="text-negative">请输入大于 0 的每分钟单价</span>
        ) : mins > 0 ? (
          <span>
            系统折算：¥{rate}/分 × {mins} 分 ={' '}
            <b className="text-positive">+¥{previewReward}</b>
          </span>
        ) : (
          <span>
            即时任务：完成直接入账 <b className="text-positive">+¥{previewReward}</b>
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block min-w-0">
          <span className="text-xs text-text-muted block mb-1">开始时间</span>
          <input
            type="time"
            required
            value={draft.startTime}
            onChange={(e) => onChange({ ...draft, startTime: e.target.value })}
            className="w-full min-w-0 max-w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
          />
        </label>
        <label className="block min-w-0">
          <span className="text-xs text-text-muted block mb-1">结束时间</span>
          <input
            type="time"
            required
            value={draft.endTime}
            onChange={(e) => onChange({ ...draft, endTime: e.target.value })}
            className="w-full min-w-0 max-w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
          />
        </label>
      </div>
      {draft.startTime && draft.endTime && draft.startTime === draft.endTime && (
        <p className="text-[11px] text-text-muted">起止相同表示全天可派发</p>
      )}
      {draft.startTime && draft.endTime && draft.startTime > draft.endTime && (
        <p className="text-[11px] text-text-muted">跨午夜时段，至次日 {draft.endTime} 结束</p>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-muted">适用星期</span>
          <span
            className={`text-[11px] font-hud ${
              draft.weekdays.length === 0 ? 'text-negative' : 'text-text-muted'
            }`}
          >
            {draft.weekdays.length === 0 ? '至少选 1 天' : weekdaysLabel(draft.weekdays)}
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAY_OPTIONS.map((w) => {
            const active = draft.weekdays.includes(w.day);
            return (
              <button
                key={w.day}
                type="button"
                onClick={() => toggleDay(w.day)}
                className={`min-h-[34px] rounded-lg text-xs border transition-colors ${
                  active
                    ? 'border-primary bg-primary/15 text-glow font-bold'
                    : 'border-line bg-panel-sub text-text-sub hover:text-text-main'
                }`}
              >
                {w.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs text-text-muted block mb-1.5">每日频率</span>
        <div className="grid grid-cols-2 gap-1.5 bg-panel-sub p-1 rounded-xl border border-line">
          {(
            [
              { key: 'once', label: '单次' },
              { key: 'multi', label: '一日多次' }
            ] as const
          ).map((opt) => {
            const active = draft.repeatMode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onChange({ ...draft, repeatMode: opt.key })}
                className={`min-h-[36px] py-1.5 rounded-lg text-xs transition-colors ${
                  active
                    ? 'bg-primary text-btn-ink font-bold'
                    : 'text-text-sub hover:text-text-main font-medium'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </>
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
  const [addDraft, setAddDraft] = useState<TaskDraft>(createInitialDraft);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<TaskDraft>(createInitialDraft);

  const startEdit = (task: TaskItem) => {
    setEditingId(task.id);
    setEditDraft({
      title: task.title,
      desc: task.desc,
      minutes: String(task.minutes),
      ratePerMin: String(task.ratePerMin),
      startTime: task.startTime || '08:00',
      endTime: task.endTime || '22:00',
      weekdays: task.weekdays && task.weekdays.length ? [...task.weekdays] : [...ALL_WEEKDAYS],
      repeatMode: task.repeatMode === 'multi' ? 'multi' : 'once'
    });
  };

  const toPayload = (draft: TaskDraft): TaskFormPayload | null => {
    const title = draft.title.trim();
    const ratePerMin = parseRate(draft.ratePerMin);
    if (!title || draft.weekdays.length === 0 || ratePerMin <= 0 || !draft.startTime || !draft.endTime) {
      return null;
    }
    return {
      title,
      desc: draft.desc.trim(),
      minutes: toInt(draft.minutes, 0, 300, 0),
      ratePerMin,
      startTime: draft.startTime,
      endTime: draft.endTime,
      weekdays: WEEKDAY_OPTIONS.map((w) => w.day).filter((d) => draft.weekdays.includes(d)),
      repeatMode: draft.repeatMode
    };
  };

  const handleTaskSubmit = (e: FormEvent) => {
    e.preventDefault();
    const payload = toPayload(addDraft);
    if (!payload) return;
    onAddTask(payload);
    setAddDraft((prev) => ({ ...prev, title: '', desc: '' }));
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (editingId === null) return;
    const payload = toPayload(editDraft);
    if (!payload) return;
    onEditTask(editingId, payload);
    setEditingId(null);
  };

  const today = todayStr();
  const addCanSubmit = Boolean(toPayload(addDraft));
  const editCanSubmit = Boolean(toPayload(editDraft));

  return (
    <section className="space-y-3">
      {/* 子视图切换 */}
      <div className="grid grid-cols-3 gap-1.5 bg-panel-bg p-1 rounded-xl border border-line">
        <button
          type="button"
          onClick={() => onChangeSubtab('tasks')}
          className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
            subtab === 'tasks'
              ? 'font-bold bg-primary text-btn-ink'
              : 'font-medium text-text-sub hover:text-text-main'
          }`}
        >
          指令池 (<span className="font-hud tabular-hud">{state.tasks.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('mistakes')}
          className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
            subtab === 'mistakes'
              ? 'font-bold bg-primary text-btn-ink'
              : 'font-medium text-text-sub hover:text-text-main'
          }`}
        >
          违纪项 (<span className="font-hud tabular-hud">{state.mistakes.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('stats')}
          className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
            subtab === 'stats'
              ? 'font-bold bg-primary text-btn-ink'
              : 'font-medium text-text-sub hover:text-text-main'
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
            <div className="flex items-center justify-between gap-2 pb-1">
              <h2 className="text-sm font-bold text-glow">指令池</h2>
              <button
                type="button"
                onClick={() => {
                  setManagingTasks((p) => !p);
                  setEditingId(null);
                }}
                className={`btn-hud-ghost min-h-[36px] px-3 py-1.5 text-xs font-semibold shrink-0 ${
                  managingTasks ? 'border-primary text-glow' : ''
                }`}
              >
                {managingTasks ? '完成' : '管理'}
              </button>
            </div>

            <div className="divide-y divide-line">
              {state.tasks.map((task) => {
                const isCurrent = task.id === state.currentTaskId;
                const isDeferred = !isCurrent && state.deferredTaskIds.includes(task.id);
                const isMulti = task.repeatMode === 'multi';
                const reward = calcTaskReward(task.ratePerMin, task.minutes);
                const durText = task.minutes > 0 ? `${task.minutes}m` : '即时';
                const timeText = timeRangeLabel(task.startTime, task.endTime);
                const dayText = weekdaysLabel(task.weekdays);
                return (
                  <div key={task.id} className="py-3 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-text-main leading-snug">
                            {task.title}
                          </span>
                          {isCurrent && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-primary/15 text-glow font-semibold">
                              当前
                            </span>
                          )}
                          {isDeferred && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-panel-sub border border-line text-text-muted">
                              暂存
                            </span>
                          )}
                          {isMulti && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-primary/12 text-glow">
                              多次
                            </span>
                          )}
                          {!isMulti && task.doneDate === today && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-positive-soft text-positive">
                              今日已完成
                            </span>
                          )}
                          {isMulti && task.todayDate === today && (task.todayCount || 0) > 0 && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-positive-soft text-positive font-hud tabular-hud">
                              今日 {task.todayCount} 次
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-text-muted mt-1 font-hud tabular-hud">
                          {timeText} · {dayText} · {durText} · ¥{task.ratePerMin}/分 · 完成{' '}
                          {task.completedCount || 0} 次
                          {managingTasks && (
                            <span className="text-positive"> · +¥{reward}</span>
                          )}
                        </div>
                      </div>

                      {managingTasks ? (
                        <div className="shrink-0 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              editingId === task.id ? setEditingId(null) : startEdit(task)
                            }
                            className="btn-hud-ghost min-h-[36px] px-3 py-1 text-xs"
                          >
                            {editingId === task.id ? '收起' : '编辑'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            className="min-h-[36px] px-3 py-1 text-xs rounded-lg bg-negative-soft border border-negative-line text-negative hover:opacity-85 transition-opacity"
                          >
                            删除
                          </button>
                        </div>
                      ) : (
                        <span className="shrink-0 font-hud tabular-hud text-sm font-bold text-positive">
                          +¥{reward}
                        </span>
                      )}
                    </div>

                    {managingTasks && editingId === task.id && (
                      <form
                        onSubmit={handleEditSubmit}
                        className="mt-3 pt-3 border-t border-line space-y-2.5"
                      >
                        <TaskFormFields draft={editDraft} onChange={setEditDraft} />
                        <button
                          type="submit"
                          disabled={!editCanSubmit}
                          className={`btn-hud-primary w-full py-2.5 text-xs ${
                            !editCanSubmit ? 'opacity-40 cursor-not-allowed' : ''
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
                className="pt-3 border-t border-line space-y-2.5"
              >
                <TaskFormFields
                  draft={addDraft}
                  onChange={setAddDraft}
                  titlePlaceholder="新增指令名称"
                />
                <button
                  type="submit"
                  disabled={!addCanSubmit}
                  className={`btn-hud-primary w-full py-2.5 text-xs flex items-center justify-center gap-1.5 ${
                    !addCanSubmit ? 'opacity-40 cursor-not-allowed' : ''
                  }`}
                >
                  <IconPlus className="w-4 h-4" />
                  <span>添加指令</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
