'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ALL_WEEKDAYS,
  LUNCH_BREAK_WINDOW,
  WEEKDAY_OPTIONS,
  calcTaskReward,
  deriveTaskLedgerStats,
  formatCooldownRemaining,
  formatIntervalLabel,
  getTaskCooldownRemainingMs,
  getTaskMinIntervalMinutes,
  getTaskTimeWindows,
  hasActiveWindowOutsideLunch,
  inferTaskMediaKind,
  round2,
  taskTimeWindowsLabel,
  weekdaysLabel,
  type LedgerEntry,
  type PublicTaskRecord,
  type RepeatMode,
  type TaskItem,
  type TaskMedia,
  type TaskMediaKind,
  type TimeWindow
} from '@/lib/host-data';
import {
  IconBolt,
  IconClose,
  IconEdit,
  IconLink,
  IconLock,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconUnlock
} from '@/components/Icons';
import { SwipeRow, type SwipeAction } from '@/components/SwipeRow';
import { useModalEffects } from '@/components/useModalEffects';
import { TaskMediaStage, isBuiltinTaskDemoUrl } from '@/components/TaskMediaStage';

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
  minIntervalMinutes: number;
  skipLunchBreak: boolean;
  media?: TaskMedia | null;
}

interface TaskPoolViewProps {
  tasks: TaskItem[];
  ledger: LedgerEntry[];
  currentTaskId: number | null;
  deferredTaskIds: number[];
  publicTasks: PublicTaskRecord[];
  publicLoading: boolean;
  publicError: string | null;
  onRefreshPublicTasks: () => void;
  onTogglePublic: (id: number) => void;
  onImportPublicTask: (record: PublicTaskRecord) => void;
  onUploadMedia?: (file: File) => Promise<{ ok: boolean; media?: TaskMedia; error?: string }>;
  onAddTask: (payload: TaskFormPayload) => void;
  onEditTask: (id: number, patch: TaskFormPayload) => void;
  onDeleteTask: (id: number) => void;
  onJumpQueue: (id: number) => void;
}

type IntervalUnit = 'min' | 'hour' | 'day';

interface TaskDraft {
  title: string;
  desc: string;
  minutes: string;
  ratePerMin: string;
  timeWindows: TimeWindow[];
  weekdays: number[];
  intervalValue: string;
  intervalUnit: IntervalUnit;
  skipLunchBreak: boolean;
  mediaUrl: string;
  mediaKind: TaskMediaKind | '';
}

function minutesToDraftInterval(minutes: number): { intervalValue: string; intervalUnit: IntervalUnit } {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return { intervalValue: '0', intervalUnit: 'min' };
  }
  if (minutes > 1440) {
    const days = minutes / 1440;
    if (Math.abs(days * 10 - Math.round(days * 10)) < 0.01) {
      return { intervalValue: String(Math.round(days * 10) / 10), intervalUnit: 'day' };
    }
  }
  if (minutes >= 60) {
    const hours = minutes / 60;
    if (Math.abs(hours * 10 - Math.round(hours * 10)) < 0.01) {
      return { intervalValue: String(Math.round(hours * 10) / 10), intervalUnit: 'hour' };
    }
  }
  return { intervalValue: String(Math.round(minutes * 10) / 10), intervalUnit: 'min' };
}

function draftIntervalToMinutes(raw: string, unit: IntervalUnit): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = parseFloat(trimmed);
  if (!Number.isFinite(n) || n < 0) return null;
  const mult = unit === 'day' ? 1440 : unit === 'hour' ? 60 : 1;
  return Math.round(Math.min(525600, n * mult) * 10) / 10;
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
    timeWindows: [{ startTime: '07:00', endTime: '22:00' }],
    weekdays: [...ALL_WEEKDAYS],
    intervalValue: '20',
    intervalUnit: 'hour',
    skipLunchBreak: true,
    mediaUrl: '',
    mediaKind: ''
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
  titlePlaceholder,
  onUploadMedia
}: {
  draft: TaskDraft;
  onChange: (next: TaskDraft) => void;
  titlePlaceholder?: string;
  onUploadMedia?: (file: File) => Promise<{ ok: boolean; media?: TaskMedia; error?: string }>;
}) {
  const [descExpanded, setDescExpanded] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaErr, setMediaErr] = useState<string | null>(null);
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
            maxLength={60}
            value={draft.desc}
            onChange={(e) => onChange({ ...draft, desc: e.target.value })}
            onBlur={() => setDescExpanded(false)}
            placeholder="具体要求（选填，最多 60 字）"
            className="w-full bg-transparent text-sm text-text-main leading-relaxed resize-none focus:outline-none break-words"
          />
          <div className="flex justify-end">
            <span
              className={`text-[11px] font-hud tabular-hud ${
                draft.desc.length >= 60 ? 'text-negative font-semibold' : 'text-text-muted'
              }`}
            >
              {draft.desc.length}/60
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

      {draft.mediaUrl ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-panel-sub border border-line px-2.5 py-2">
          <div className="w-11 h-11 rounded-lg overflow-hidden border border-line bg-panel-sub/60 shrink-0 flex items-center justify-center">
            {(draft.mediaKind || inferTaskMediaKind(draft.mediaUrl)) === 'video' ? (
              <video
                src={draft.mediaUrl}
                muted
                loop
                playsInline
                autoPlay
                className="w-full h-full object-contain"
              />
            ) : (draft.mediaKind || inferTaskMediaKind(draft.mediaUrl)) === 'image' ? (
              <img
                src={draft.mediaUrl}
                alt=""
                className={`w-full h-full object-contain p-0.5 ${isBuiltinTaskDemoUrl(draft.mediaUrl) ? 'task-demo-ink' : ''}`}
              />
            ) : (
              <IconLink className="w-4 h-4 text-glow" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-text-main truncate">{draft.mediaUrl}</div>
            <div className="text-[11px] text-text-muted">
              {(draft.mediaKind || inferTaskMediaKind(draft.mediaUrl)) === 'video'
                ? '视频'
                : (draft.mediaKind || inferTaskMediaKind(draft.mediaUrl)) === 'image'
                  ? '动图/图片'
                  : '链接'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setMediaErr(null);
              onChange({ ...draft, mediaUrl: '', mediaKind: '' });
            }}
            aria-label="清除"
            className="btn-hud-ghost w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-text-muted hover:text-negative"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <input
              type="url"
              inputMode="url"
              value={draft.mediaUrl}
              onChange={(e) => {
                setMediaErr(null);
                const val = e.target.value;
                onChange({ ...draft, mediaUrl: val, mediaKind: val.trim() ? inferTaskMediaKind(val) : '' });
              }}
              placeholder="动图 / 图片链接（选填）"
              className="flex-1 min-w-0 bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
            {onUploadMedia && (
              <label
                className={`btn-hud-ghost min-h-[38px] px-3 text-xs font-medium inline-flex items-center justify-center shrink-0 cursor-pointer ${
                  uploadingMedia ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                {uploadingMedia ? '上传中' : '上传'}
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  disabled={uploadingMedia}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setMediaErr(null);
                    setUploadingMedia(true);
                    try {
                      const res = await onUploadMedia(file);
                      if (res.ok && res.media) {
                        onChange({ ...draft, mediaUrl: res.media.url, mediaKind: res.media.kind });
                      } else {
                        setMediaErr(res.error || '上传失败');
                      }
                    } finally {
                      setUploadingMedia(false);
                    }
                  }}
                />
              </label>
            )}
          </div>
          {mediaErr && <p className="text-[11px] text-negative">{mediaErr}</p>}
        </div>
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

      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel-sub px-3 py-2">
        <div className="min-w-0 flex items-baseline gap-1.5">
          <span className="text-xs font-medium text-text-main">避开午休</span>
          <span className="text-[11px] font-hud tabular-hud text-text-muted">
            {LUNCH_BREAK_WINDOW.label}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={draft.skipLunchBreak}
          aria-label="避开午休"
          onClick={() => onChange({ ...draft, skipLunchBreak: !draft.skipLunchBreak })}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
            draft.skipLunchBreak
              ? 'border-primary bg-primary/15'
              : 'border-line-strong bg-panel'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full transition-transform ${
              draft.skipLunchBreak
                ? 'translate-x-5 bg-primary shadow-sm'
                : 'translate-x-1 bg-text-muted/60'
            }`}
          />
        </button>
      </div>
      {draft.skipLunchBreak &&
        draft.timeWindows.every((w) => Boolean(w.startTime && w.endTime)) &&
        !hasActiveWindowOutsideLunch(draft.timeWindows, true) && (
          <p className="text-[11px] text-negative">
            当前时段全部落在午休（{LUNCH_BREAK_WINDOW.label}）内，任务将无法触发
          </p>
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

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="text-xs text-text-muted shrink-0">任务间隔至少</span>
        <div className="flex items-center rounded-xl border border-line-strong bg-panel-sub overflow-hidden focus-within:border-primary">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={draft.intervalValue}
            onChange={(e) => onChange({ ...draft, intervalValue: e.target.value })}
            placeholder="0"
            aria-label="任务间隔时长"
            className="w-16 bg-transparent px-2.5 py-2 text-sm font-hud tabular-hud text-text-main text-right focus:outline-none"
          />
          <select
            value={draft.intervalUnit}
            onChange={(e) => onChange({ ...draft, intervalUnit: e.target.value as IntervalUnit })}
            aria-label="间隔单位"
            className="bg-transparent border-l border-line px-2.5 py-2 text-xs font-medium text-text-sub focus:outline-none cursor-pointer"
          >
            <option value="min">分钟</option>
            <option value="hour">小时</option>
            <option value="day">天</option>
          </select>
        </div>
      </div>
    </>
  );
}

function TaskFormModal({
  open,
  title,
  itemId,
  submitLabel,
  draft,
  canSubmit,
  onChange,
  onUploadMedia,
  onClose,
  onSubmit
}: {
  open: boolean;
  title: string;
  itemId?: number | null;
  submitLabel: string;
  draft: TaskDraft;
  canSubmit: boolean;
  onChange: (next: TaskDraft) => void;
  onUploadMedia?: (file: File) => Promise<{ ok: boolean; media?: TaskMedia; error?: string }>;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}) {
  useModalEffects(open, onClose);
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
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
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-glow">{title}</span>
              {itemId != null && (
                <span className="font-hud tabular-hud text-[11px] text-text-muted select-all">
                  #{itemId}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost w-9 h-9 flex items-center justify-center"
              aria-label="关闭弹窗"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>

          <TaskFormFields draft={draft} onChange={onChange} titlePlaceholder="输入指令名称" onUploadMedia={onUploadMedia} />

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

function taskAvatarChar(title: string): string {
  const trimmed = title.trim();
  const cjkOrAlpha = trimmed.match(/[\u4e00-\u9fffA-Za-z]/);
  if (cjkOrAlpha) return cjkOrAlpha[0].toUpperCase();
  return trimmed.slice(0, 1) || '令';
}

function TaskThumb({ title, media }: { title: string; media?: TaskMedia | null }) {
  return (
    <div className="w-11 h-11 rounded-lg overflow-hidden border border-line/70 bg-panel-sub/60 shrink-0 flex items-center justify-center">
      {media?.kind === 'image' ? (
        <img
          src={media.url}
          alt={title}
          loading="lazy"
          className={`w-full h-full object-contain p-1 ${
            isBuiltinTaskDemoUrl(media.url) ? 'task-demo-ink' : ''
          }`}
        />
      ) : media?.kind === 'video' ? (
        <video
          src={media.url}
          muted
          loop
          playsInline
          autoPlay
          className="w-full h-full object-contain"
        />
      ) : media?.kind === 'link' ? (
        <IconLink className="w-4 h-4 text-text-muted" />
      ) : (
        <span className="text-sm font-semibold text-text-muted select-none">
          {taskAvatarChar(title)}
        </span>
      )}
    </div>
  );
}

interface TaskSummaryTarget {
  title: string;
  desc: string;
  media?: TaskMedia | null;
  publicItem?: PublicTaskRecord;
  canImport?: boolean;
}

function TaskSummaryModal({
  target,
  onClose,
  onImport
}: {
  target: TaskSummaryTarget | null;
  onClose: () => void;
  onImport?: (item: PublicTaskRecord) => void;
}) {
  useModalEffects(Boolean(target), onClose);
  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-modal-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={target.title}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-panel border border-line-strong shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-text-main leading-snug">
            {target.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-7 h-7 -mt-0.5 -mr-1 rounded-full flex items-center justify-center shrink-0 text-text-muted hover:text-text-main hover:bg-panel-sub active:scale-90 transition"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {target.media && (
          <TaskMediaStage media={target.media} title={target.title} size="summary" />
        )}

        <p className="text-sm text-text-sub leading-relaxed whitespace-pre-wrap break-words">
          {target.desc?.trim() || '暂无介绍'}
        </p>

        {target.canImport && target.publicItem && onImport && (
          <button
            type="button"
            onClick={() => {
              onImport(target.publicItem!);
              onClose();
            }}
            className="btn-hud-primary w-full min-h-[40px] text-xs font-semibold"
          >
            导入
          </button>
        )}
      </div>
    </div>
  );
}

export function TaskPoolView({
  tasks,
  ledger,
  currentTaskId,
  deferredTaskIds,
  publicTasks,
  publicLoading,
  publicError,
  onRefreshPublicTasks,
  onTogglePublic,
  onImportPublicTask,
  onUploadMedia,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onJumpQueue
}: TaskPoolViewProps) {
  const [poolTab, setPoolTab] = useState<'mine' | 'public'>('mine');
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formDraft, setFormDraft] = useState<TaskDraft>(createInitialDraft);
  const [summaryTarget, setSummaryTarget] = useState<TaskSummaryTarget | null>(null);

  const openAddModal = () => {
    setOpenSwipeId(null);
    setEditingId(null);
    setFormDraft(createInitialDraft());
    setModalMode('add');
  };

  const openEditModal = (task: TaskItem) => {
    setOpenSwipeId(null);
    setEditingId(task.id);
    const windows = getTaskTimeWindows(task);
    setFormDraft({
      title: task.title,
      desc: task.desc,
      minutes: String(task.minutes),
      ratePerMin: String(task.ratePerMin),
      timeWindows: windows.map((w) => ({ ...w })),
      weekdays: task.weekdays && task.weekdays.length ? [...task.weekdays] : [...ALL_WEEKDAYS],
      ...minutesToDraftInterval(getTaskMinIntervalMinutes(task)),
      skipLunchBreak: Boolean(task.skipLunchBreak),
      mediaUrl: task.media?.url ?? '',
      mediaKind: task.media?.kind ?? ''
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
    const minIntervalMinutes = draftIntervalToMinutes(draft.intervalValue, draft.intervalUnit);
    if (
      !title ||
      draft.weekdays.length === 0 ||
      ratePerMin <= 0 ||
      minIntervalMinutes === null ||
      validWindows.length === 0 ||
      validWindows.length !== draft.timeWindows.length ||
      !hasActiveWindowOutsideLunch(validWindows, draft.skipLunchBreak)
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
      minIntervalMinutes,
      repeatMode: minIntervalMinutes < 1440 ? 'multi' : 'once',
      skipLunchBreak: draft.skipLunchBreak,
      media: draft.mediaUrl.trim()
        ? {
            url: draft.mediaUrl.trim(),
            kind: draft.mediaKind || inferTaskMediaKind(draft.mediaUrl)
          }
        : null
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

  const taskStatsById = deriveTaskLedgerStats(tasks, ledger);
  const canSubmit = Boolean(toPayload(formDraft));
  const importedPublicIds = new Set(
    tasks.map((t) => t.sourcePublicId).filter((id): id is string => Boolean(id))
  );
  const ownPublicIds = new Set(
    tasks
      .filter((t) => t.isPublic && t.publicId)
      .map((t) => t.publicId as string)
  );

  return (
    <>
      <div className="hud-frame-wrap">
        <div className="hud-frame-body p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-1">
            <div className="inline-flex items-center gap-0.5 bg-panel-sub p-0.5 rounded-lg border border-line">
              <button
                type="button"
                onClick={() => {
                  setOpenSwipeId(null);
                  setPoolTab('mine');
                }}
                className={`px-3 py-1 rounded-md text-xs transition-colors ${
                  poolTab === 'mine'
                    ? 'font-bold bg-primary text-btn-ink'
                    : 'font-medium text-text-sub hover:text-text-main'
                }`}
              >
                我的
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenSwipeId(null);
                  setPoolTab('public');
                  onRefreshPublicTasks();
                }}
                className={`px-3 py-1 rounded-md text-xs transition-colors ${
                  poolTab === 'public'
                    ? 'font-bold bg-primary text-btn-ink'
                    : 'font-medium text-text-sub hover:text-text-main'
                }`}
              >
                发现
              </button>
            </div>
            {poolTab === 'mine' ? (
              <button
                type="button"
                onClick={openAddModal}
                className="w-7 h-7 -mr-1 rounded-full flex items-center justify-center shrink-0 text-glow hover:bg-panel-sub active:scale-90 transition"
                aria-label="新增指令"
                title="新增指令"
              >
                <IconPlus className="w-4 h-4" strokeWidth={2} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onRefreshPublicTasks}
                disabled={publicLoading}
                className="w-7 h-7 -mr-1 rounded-full flex items-center justify-center shrink-0 text-glow hover:bg-panel-sub active:scale-90 transition disabled:opacity-50"
                aria-label="刷新"
                title="刷新"
              >
                <IconRefresh className={`w-4 h-4 ${publicLoading ? 'animate-spin' : ''}`} strokeWidth={2} />
              </button>
            )}
          </div>

          {poolTab === 'public' ? (
            publicLoading && publicTasks.length === 0 ? (
              <div className="text-center text-sm text-text-muted py-10">加载中…</div>
            ) : publicError && publicTasks.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <div className="text-sm text-text-muted">{publicError}</div>
                <button
                  type="button"
                  onClick={onRefreshPublicTasks}
                  className="btn-hud-ghost px-3 py-1.5 text-xs font-medium"
                >
                  重试
                </button>
              </div>
            ) : publicTasks.length === 0 ? (
              <div className="text-center text-sm text-text-muted py-10">暂无内容</div>
            ) : (
              <div className="divide-y divide-line">
                {publicTasks.map((item) => {
                  const def = item.task;
                  const reward = calcTaskReward(def.ratePerMin, def.minutes);
                  const durText = def.minutes > 0 ? `${def.minutes}m` : '即时';
                  const timeText = taskTimeWindowsLabel(def);
                  const dayText = weekdaysLabel(def.weekdays);
                  const isMine = item.isMine || ownPublicIds.has(item.publicId);
                  const isImported = importedPublicIds.has(item.publicId);
                  return (
                    <div
                      key={item.publicId}
                      className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSummaryTarget({
                            title: def.title,
                            desc: def.desc,
                            media: def.media ?? null,
                            publicItem: item,
                            canImport: !isMine && !isImported
                          })
                        }
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer active:opacity-80 transition-opacity"
                      >
                        <TaskThumb title={def.title} media={def.media} />
                        <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-text-main leading-snug">
                            {def.title}
                          </span>
                          <span className="text-[11px] text-text-muted">
                            {item.ownerName}
                          </span>
                        </div>
                        <div className="text-xs text-text-muted mt-1 font-hud tabular-hud">
                          {timeText} · {dayText} · {durText} ·{' '}
                          <span className="text-positive font-semibold whitespace-nowrap">+¥{reward}</span>
                        </div>
                        </div>
                      </button>

                      {isMine ? (
                        <span className="shrink-0 text-[11px] text-text-muted font-medium px-2 py-1">
                          我的
                        </span>
                      ) : isImported ? (
                        <span className="shrink-0 text-[11px] text-positive font-medium px-2 py-1">
                          已用
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onImportPublicTask(item)}
                          className="shrink-0 btn-hud-ghost min-h-[30px] px-2.5 py-1 text-xs font-semibold text-glow active:scale-95 transition"
                        >
                          导入
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : !tasks.length ? (
            <div className="text-center text-sm text-text-muted py-10">
              暂无指令，点右上角「+」添加
            </div>
          ) : (
          <div
            className="divide-y divide-line"
            onClick={() => {
              if (openSwipeId) setOpenSwipeId(null);
            }}
          >
            {tasks.map((task) => {
              const rowId = String(task.id);
              const isCurrent = task.id === currentTaskId;
              const isDeferred = !isCurrent && deferredTaskIds.includes(task.id);
              const isLinked = Boolean(task.sourcePublicId);
              const isPublic = !isLinked && Boolean(task.isPublic);
              const minInterval = getTaskMinIntervalMinutes(task);
              const cooldownMs = getTaskCooldownRemainingMs(task);
              const reward = calcTaskReward(task.ratePerMin, task.minutes);
              const durText = task.minutes > 0 ? `${task.minutes}m` : '即时';
              const timeText = taskTimeWindowsLabel(task);
              const dayText = weekdaysLabel(task.weekdays);
              const swipeActions: SwipeAction[] = [
                ...(!isCurrent
                  ? [
                      {
                        key: 'jump',
                        label: isDeferred ? '切回' : '插队',
                        icon: <IconBolt className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                        tone: 'amber' as const,
                        onAction: () => onJumpQueue(task.id)
                      }
                    ]
                  : []),
                ...(!isLinked
                  ? [
                      {
                        key: 'visibility',
                        label: isPublic ? '公开' : '私有',
                        icon: isPublic ? (
                          <IconUnlock className="w-[15px] h-[15px]" strokeWidth={2.1} />
                        ) : (
                          <IconLock className="w-[15px] h-[15px]" strokeWidth={2.1} />
                        ),
                        tone: isPublic ? ('green' as const) : ('neutral' as const),
                        onAction: () => onTogglePublic(task.id)
                      },
                      {
                        key: 'edit',
                        label: '编辑',
                        icon: <IconEdit className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                        tone: 'blue' as const,
                        onAction: () => openEditModal(task)
                      }
                    ]
                  : []),
                {
                  key: 'delete',
                  label: isLinked ? '移除' : '删除',
                  confirmLabel: '确认',
                  icon: <IconTrash className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                  tone: 'red',
                  onAction: () => onDeleteTask(task.id)
                }
              ];
              return (
                <div key={task.id} className="py-1 first:pt-0 last:pb-0">
                  <SwipeRow
                    id={rowId}
                    isOpen={openSwipeId === rowId}
                    onOpenChange={setOpenSwipeId}
                    actions={swipeActions}
                    roundedClass="rounded-[14px]"
                  >
                    <div
                      onClick={(e) => {
                        if (openSwipeId) {
                          e.stopPropagation();
                          setOpenSwipeId(null);
                          return;
                        }
                        setSummaryTarget({
                          title: task.title,
                          desc: task.desc,
                          media: task.media ?? null
                        });
                      }}
                      className="py-2 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <TaskThumb title={task.title} media={task.media} />
                        <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-text-main leading-snug">
                            {task.title}
                          </span>
                          {isPublic && (
                            <IconUnlock
                              className="w-3.5 h-3.5 text-positive shrink-0"
                              strokeWidth={2}
                            />
                          )}
                          {isLinked && (
                            <IconLink
                              className="w-3.5 h-3.5 text-primary shrink-0"
                              strokeWidth={2}
                            />
                          )}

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
                          <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-primary/12 text-glow font-hud tabular-hud">
                            {minInterval > 0 ? `间隔≥${formatIntervalLabel(minInterval)}` : '不限间隔'}
                          </span>
                          {task.skipLunchBreak && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-panel-sub border border-line text-text-muted">
                              避开午休
                            </span>
                          )}
                          {cooldownMs > 0 && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-panel-sub border border-line text-text-muted font-hud tabular-hud">
                              冷却中 · 剩 {formatCooldownRemaining(cooldownMs)}
                            </span>
                          )}
                          {(taskStatsById.get(task.id)?.todayCount ?? 0) > 0 && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-positive-soft text-positive font-hud tabular-hud">
                              今日 {taskStatsById.get(task.id)?.todayCount ?? 0} 次
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-text-muted mt-1 font-hud tabular-hud">
                          {timeText} · {dayText} · {durText} · ¥{task.ratePerMin}/分 · 完成{' '}
                          {taskStatsById.get(task.id)?.totalCount ?? 0} 次
                        </div>
                        </div>
                      </div>

                      <span className="shrink-0 font-hud tabular-hud text-sm font-bold text-positive">
                        +¥{reward}
                      </span>
                    </div>
                  </SwipeRow>
                </div>
              );
            })}
          </div>
          )}
        </div>
      </div>

      <TaskSummaryModal
        target={summaryTarget}
        onClose={() => setSummaryTarget(null)}
        onImport={onImportPublicTask}
      />

      <TaskFormModal
        open={modalMode !== null}
        title={modalMode === 'edit' ? '编辑指令' : '新增指令'}
        itemId={modalMode === 'edit' ? editingId : null}
        submitLabel={modalMode === 'edit' ? '保存修改' : '添加指令'}
        draft={formDraft}
        canSubmit={canSubmit}
        onChange={setFormDraft}
        onUploadMedia={onUploadMedia}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </>
  );
}
