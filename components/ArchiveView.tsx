'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ALL_WEEKDAYS,
  WEEKDAY_OPTIONS,
  calcTaskReward,
  getTaskTimeWindows,
  round2,
  taskTimeWindowsLabel,
  todayStr,
  weekdaysLabel,
  type HostState,
  type RepeatMode,
  type TaskItem,
  type TimeWindow
} from '@/lib/host-data';
import { StatsView } from '@/components/StatsView';
import { MistakeView } from '@/components/MistakeView';
import { IconClose, IconPlus } from '@/components/Icons';

export type ArchiveSubtab = 'tasks' | 'mistakes' | 'stats';

export interface TaskFormPayload {
  title: string;
  desc: string;
  minutes: number;
  ratePerMin: number;
  startTime: string;
  endTime: string;
  timeWindows: TimeWindow[];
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
  timeWindows: TimeWindow[];
  weekdays: number[];
  repeatMode: RepeatMode;
}

const DEFAULT_EXTRA_WINDOWS: TimeWindow[] = [
  { startTime: '08:00', endTime: '09:00' },
  { startTime: '12:00', endTime: '13:00' },
  { startTime: '20:00', endTime: '21:00' }
];

function createInitialDraft(): TaskDraft {
  return {
    title: '',
    desc: '',
    minutes: '15',
    ratePerMin: '5',
    timeWindows: [{ startTime: '08:00', endTime: '22:00' }],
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
  const [descExpanded, setDescExpanded] = useState(false);
  const descRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (descExpanded && descRef.current) {
      const el = descRef.current;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
  }, [descExpanded]);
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

  const updateWindow = (idx: number, field: 'startTime' | 'endTime', value: string) => {
    const next = draft.timeWindows.map((w, i) => (i === idx ? { ...w, [field]: value } : w));
    onChange({ ...draft, timeWindows: next });
  };

  const addWindow = () => {
    if (draft.timeWindows.length >= 3) return;
    const preset = DEFAULT_EXTRA_WINDOWS[draft.timeWindows.length] || {
      startTime: '20:00',
      endTime: '21:00'
    };
    onChange({ ...draft, timeWindows: [...draft.timeWindows, { ...preset }] });
  };

  const removeWindow = (idx: number) => {
    if (draft.timeWindows.length <= 1) return;
    onChange({
      ...draft,
      timeWindows: draft.timeWindows.filter((_, i) => i !== idx)
    });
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
        autoFocus
        className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
      />
      {descExpanded ? (
        <div className="w-full bg-panel-sub border border-primary rounded-xl px-3 pt-2.5 pb-1.5 transition-all">
          <textarea
            ref={descRef}
            rows={3}
            maxLength={80}
            value={draft.desc}
            onChange={(e) => onChange({ ...draft, desc: e.target.value })}
            onBlur={() => setDescExpanded(false)}
            placeholder="具体要求（选填，最多 80 字）"
            className="w-full bg-transparent text-sm text-text-main leading-relaxed resize-none focus:outline-none break-words"
          />
          <div className="flex justify-end">
            <span
              className={`text-[11px] font-hud tabular-hud ${
                draft.desc.length >= 80 ? 'text-negative font-semibold' : 'text-text-muted'
              }`}
            >
              {draft.desc.length}/80
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setDescExpanded(true)}
          className="w-full text-left bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm focus:outline-none hover:border-primary/60 transition-colors"
        >
          <span className={`block truncate ${draft.desc ? 'text-text-main' : 'text-text-muted'}`}>
            {draft.desc || '具体要求（选填）'}
          </span>
        </button>
      )}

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

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-text-muted">
            可执行时段（{draft.timeWindows.length}/3）
          </span>
          {draft.timeWindows.length < 3 && (
            <button
              type="button"
              onClick={addWindow}
              className="btn-hud-ghost min-h-[30px] px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <IconPlus className="w-3 h-3" />
              <span>添加时段</span>
            </button>
          )}
        </div>

        <div className="space-y-2">
          {draft.timeWindows.map((win, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-hud text-text-muted w-9 shrink-0">
                  时段{idx + 1}
                </span>
                <input
                  type="time"
                  required
                  value={win.startTime}
                  onChange={(e) => updateWindow(idx, 'startTime', e.target.value)}
                  aria-label={`时段 ${idx + 1} 开始时间`}
                  className="flex-1 min-w-0 bg-panel-sub border border-line-strong rounded-xl px-2.5 py-2 text-sm font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                />
                <span className="text-xs text-text-muted shrink-0">–</span>
                <input
                  type="time"
                  required
                  value={win.endTime}
                  onChange={(e) => updateWindow(idx, 'endTime', e.target.value)}
                  aria-label={`时段 ${idx + 1} 结束时间`}
                  className="flex-1 min-w-0 bg-panel-sub border border-line-strong rounded-xl px-2.5 py-2 text-sm font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                />
                {draft.timeWindows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeWindow(idx)}
                    aria-label={`删除时段 ${idx + 1}`}
                    className="btn-hud-ghost w-8 h-8 flex items-center justify-center shrink-0 text-text-muted hover:text-negative"
                  >
                    <IconClose className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {win.startTime && win.endTime && win.startTime === win.endTime && (
                <p className="text-[11px] text-text-muted pl-10">起止相同表示全天可派发</p>
              )}
              {win.startTime && win.endTime && win.startTime > win.endTime && (
                <p className="text-[11px] text-text-muted pl-10">
                  跨午夜时段，至次日 {win.endTime} 结束
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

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
                className={`min-h-[34px] rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'border-primary bg-primary/15 text-glow font-bold'
                    : 'border-line bg-panel-sub text-text-muted hover:text-text-main'
                }`}
              >
                {w.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs text-text-muted block">每日频次</span>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { key: 'once', label: '每天 1 次' },
              { key: 'multi', label: '每天多次' }
            ] as const
          ).map((opt) => {
            const active = draft.repeatMode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onChange({ ...draft, repeatMode: opt.key })}
                className={`min-h-[36px] rounded-xl text-xs border transition-colors ${
                  active
                    ? 'border-primary bg-primary/15 text-glow font-bold'
                    : 'border-line bg-panel-sub text-text-sub hover:text-text-main'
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

function TaskFormModal({
  open,
  title,
  submitLabel,
  draft,
  canSubmit,
  onChange,
  onClose,
  onSubmit
}: {
  open: boolean;
  title: string;
  submitLabel: string;
  draft: TaskDraft;
  canSubmit: boolean;
  onChange: (next: TaskDraft) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="hud-frame-wrap hud-frame-strong w-full max-w-[400px] animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={onSubmit}
          className="hud-frame-body p-4 max-h-[86vh] overflow-y-auto space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-glow">{title}</span>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost w-9 h-9 flex items-center justify-center"
              aria-label="关闭弹窗"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>

          <TaskFormFields draft={draft} onChange={onChange} titlePlaceholder="输入指令名称" />

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost flex-1 min-h-[42px] text-xs font-semibold"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`btn-hud-primary flex-1 min-h-[42px] text-xs ${
                !canSubmit ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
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
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formDraft, setFormDraft] = useState<TaskDraft>(createInitialDraft);

  const openAddModal = () => {
    setEditingId(null);
    setFormDraft(createInitialDraft());
    setModalMode('add');
  };

  const openEditModal = (task: TaskItem) => {
    setEditingId(task.id);
    const windows = getTaskTimeWindows(task);
    setFormDraft({
      title: task.title,
      desc: task.desc,
      minutes: String(task.minutes),
      ratePerMin: String(task.ratePerMin),
      timeWindows: windows.map((w) => ({ ...w })),
      weekdays: task.weekdays && task.weekdays.length ? [...task.weekdays] : [...ALL_WEEKDAYS],
      repeatMode: task.repeatMode === 'multi' ? 'multi' : 'once'
    });
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingId(null);
  };

  const toPayload = (draft: TaskDraft): TaskFormPayload | null => {
    const title = draft.title.trim();
    const ratePerMin = parseRate(draft.ratePerMin);
    const validWindows = draft.timeWindows
      .slice(0, 3)
      .filter((w) => Boolean(w.startTime && w.endTime));
    if (
      !title ||
      draft.weekdays.length === 0 ||
      ratePerMin <= 0 ||
      validWindows.length === 0 ||
      validWindows.length !== draft.timeWindows.length
    ) {
      return null;
    }
    return {
      title,
      desc: draft.desc.trim(),
      minutes: toInt(draft.minutes, 0, 300, 0),
      ratePerMin,
      startTime: validWindows[0].startTime,
      endTime: validWindows[0].endTime,
      timeWindows: validWindows,
      weekdays: WEEKDAY_OPTIONS.map((w) => w.day).filter((d) => draft.weekdays.includes(d)),
      repeatMode: draft.repeatMode
    };
  };

  const handleModalSubmit = (e: FormEvent) => {
    e.preventDefault();
    const payload = toPayload(formDraft);
    if (!payload) return;
    if (modalMode === 'edit' && editingId !== null) {
      onEditTask(editingId, payload);
    } else if (modalMode === 'add') {
      onAddTask(payload);
    }
    closeModal();
  };

  const today = todayStr();
  const canSubmit = Boolean(toPayload(formDraft));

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
                onClick={() => setManagingTasks((p) => !p)}
                className={`btn-hud-ghost min-h-[36px] px-3 py-1.5 text-xs font-semibold shrink-0 ${
                  managingTasks ? 'border-primary text-glow' : ''
                }`}
              >
                {managingTasks ? '完成' : '管理'}
              </button>
            </div>

            {managingTasks && (
              <button
                type="button"
                onClick={openAddModal}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-dashed border-primary/40 bg-panel-sub/70 hover:bg-primary/10 hover:border-primary/70 text-glow text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <IconPlus className="w-3.5 h-3.5" />
                <span>新增指令</span>
              </button>
            )}

            <div className="divide-y divide-line">
              {state.tasks.map((task) => {
                const isCurrent = task.id === state.currentTaskId;
                const isDeferred = !isCurrent && state.deferredTaskIds.includes(task.id);
                const isMulti = task.repeatMode === 'multi';
                const reward = calcTaskReward(task.ratePerMin, task.minutes);
                const durText = task.minutes > 0 ? `${task.minutes}m` : '即时';
                const timeText = taskTimeWindowsLabel(task);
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
                            onClick={() => openEditModal(task)}
                            className="btn-hud-ghost min-h-[36px] px-3 py-1 text-xs"
                          >
                            编辑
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
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <TaskFormModal
        open={modalMode !== null}
        title={modalMode === 'edit' ? '编辑指令' : '新增指令'}
        submitLabel={modalMode === 'edit' ? '保存修改' : '添加指令'}
        draft={formDraft}
        canSubmit={canSubmit}
        onChange={setFormDraft}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </section>
  );
}
