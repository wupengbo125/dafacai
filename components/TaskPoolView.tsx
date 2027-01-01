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
} from '@/lib/host-domain';
import {
  IconBolt,
  IconClose,
  IconEdit,
  IconHourglass,
  IconLink,
  IconLock,
  IconPause,
  IconPlay,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconUnlock
} from '@/components/Icons';
import { SwipeRow, type SwipeAction } from '@/components/SwipeRow';
import { BottomSheet } from '@/components/BottomSheet';
import { TaskMediaStage } from '@/components/TaskMediaStage';
import { isBuiltinTaskDemoUrl, useResolvedMediaUrl } from '@/lib/assets';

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

/** 指令资产分桶：全部 / 自建私有 / 我发布的（已公开）/ 已导入。 */
export type TaskVisibilityFilter = 'all' | 'private' | 'public' | 'imported';

interface TaskPoolViewProps {
  mode?: 'mine' | 'public' | 'all';
  /** 从「我的」资产入口进来时预选的分桶（配合 key 重挂载生效）。 */
  initialVisibilityFilter?: TaskVisibilityFilter;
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
  onGoDiscover?: () => void;
}

type TaskSortKey = 'recent' | 'added' | 'reward';
const SORT_STORAGE_KEY = 'host_task_sort_v1';

function loadSortKey(): TaskSortKey {
  try {
    const v = localStorage.getItem(SORT_STORAGE_KEY);
    return v === 'added' || v === 'reward' ? v : 'recent';
  } catch {
    return 'recent';
  }
}

const DEFAULT_BOILERPLATE_DESC = '按指令认真执行，完成后自动抽下一条。';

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
  return Math.min(1000, Math.max(1, Math.round(n)));
}

function TaskFormFields({
  draft,
  onChange,
  titlePlaceholder,
  autoFocusTitle = false,
  onUploadMedia
}: {
  draft: TaskDraft;
  onChange: (next: TaskDraft) => void;
  titlePlaceholder?: string;
  autoFocusTitle?: boolean;
  onUploadMedia?: (file: File) => Promise<{ ok: boolean; media?: TaskMedia; error?: string }>;
}) {
  const [descExpanded, setDescExpanded] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaErr, setMediaErr] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const descRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!autoFocusTitle || typeof window === 'undefined') return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    const id = window.requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [autoFocusTitle]);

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
        ref={titleRef}
        type="text"
        required
        value={draft.title}
        onChange={(e) => onChange({ ...draft, title: e.target.value.slice(0, 36) })}
        placeholder={titlePlaceholder || '指令名称'}
        className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
      />
      {descExpanded ? (
        <div className="w-full bg-panel-sub border border-primary rounded-xl px-3 pt-2.5 pb-1.5 transition-all">
          <textarea
            ref={descRef}
            rows={3}
            value={draft.desc}
            onChange={(e) => onChange({ ...draft, desc: e.target.value.slice(0, 60) })}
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
          <div className={`w-11 h-11 rounded-lg overflow-hidden border border-line shrink-0 flex items-center justify-center ${(draft.mediaKind || inferTaskMediaKind(draft.mediaUrl)) === 'image' ? 'task-media-paper' : 'bg-panel-sub/60'}`}>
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
              placeholder="动图链接 GIF/WebP（选填）"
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
                  accept="image/gif,image/webp,image/png,image/jpeg"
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
          <p className="text-[11px] text-text-muted leading-relaxed">
            支持 GIF / 动画 WebP 动图（≤2MB，建议透明底）。
          </p>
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
              : 'border-line-strong bg-panel-bg'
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
  autoFocusTitle = false,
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
  autoFocusTitle?: boolean;
  onChange: (next: TaskDraft) => void;
  onUploadMedia?: (file: File) => Promise<{ ok: boolean; media?: TaskMedia; error?: string }>;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}) {
  if (!open) return null;
  return (
    <BottomSheet
      title={title}
      subtitle={itemId != null ? `指令 #${itemId}` : '系统将按时派发，完成得赏金'}
      fullHeight
      onClose={onClose}
    >
        <form onSubmit={onSubmit} className="space-y-3 pb-2">

          <TaskFormFields draft={draft} onChange={onChange} titlePlaceholder="输入指令名称" autoFocusTitle={autoFocusTitle} onUploadMedia={onUploadMedia} />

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
    </BottomSheet>
  );
}

function taskAvatarChar(title: string): string {
  const trimmed = title.trim();
  const cjkOrAlpha = trimmed.match(/[\u4e00-\u9fffA-Za-z]/);
  if (cjkOrAlpha) return cjkOrAlpha[0].toUpperCase();
  return trimmed.slice(0, 1) || '令';
}

function TaskThumb({ title, media }: { title: string; media?: TaskMedia | null }) {
  const resolvedUrl = useResolvedMediaUrl(media?.url ?? '');
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => { setImgFailed(false); }, [resolvedUrl]);
  const isBuiltin = Boolean(media?.kind === 'image' && isBuiltinTaskDemoUrl(media.url));
  const showImage = media?.kind === 'image' && Boolean(resolvedUrl) && !imgFailed;
  return (
    <div className={`w-11 h-11 rounded-lg overflow-hidden border border-line/70 shrink-0 flex items-center justify-center ${showImage ? 'task-media-paper' : 'bg-panel-sub/60'}`}>
      {showImage ? (
        <img
          src={resolvedUrl ?? undefined}
          alt={title}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-contain p-1 ${
            isBuiltin ? 'task-demo-ink' : ''
          }`}
        />
      ) : media?.kind === 'video' ? (
        <video
          src={resolvedUrl ?? undefined}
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
  reward: number;
  durationLabel: string;
  timeLabel: string;
  dayLabel: string;
  intervalLabel: string;
  statusLabel?: string;
  ownerName?: string;
  media?: TaskMedia | null;
  publicItem?: PublicTaskRecord;
  canImport?: boolean;
}

function isCustomDesc(desc?: string | null): boolean {
  const clean = desc?.trim() ?? '';
  return Boolean(clean && clean !== DEFAULT_BOILERPLATE_DESC);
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
  if (!target) return null;
  const showDesc = isCustomDesc(target.desc);

  return (
    <BottomSheet title={target.title} onClose={onClose}>
      <div className="space-y-4 pb-2">
        {target.media && (
          <TaskMediaStage media={target.media} title={target.title} size="summary" />
        )}

        {showDesc && (
          <p className="text-sm text-text-sub leading-relaxed whitespace-pre-wrap break-words">
            {target.desc.trim()}
          </p>
        )}

        <div className="rounded-xl bg-panel-sub border border-line px-3.5 py-2.5 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-text-muted shrink-0">赏金</span>
            <span className="font-hud tabular-hud text-right">
              <b className="text-positive">+¥{target.reward}</b>
              <span className="text-text-muted"> · {target.durationLabel}</span>
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-text-muted shrink-0">时段</span>
            <span className="font-hud tabular-hud text-text-main text-right">{target.timeLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-text-muted shrink-0">星期</span>
            <span className="text-text-main text-right">{target.dayLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-text-muted shrink-0">间隔</span>
            <span className="font-hud tabular-hud text-text-main text-right">{target.intervalLabel}</span>
          </div>
          {(target.ownerName || target.statusLabel) && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-text-muted shrink-0">{target.ownerName ? '来源' : '状态'}</span>
              <span className="text-text-main text-right">{target.ownerName || target.statusLabel}</span>
            </div>
          )}
        </div>

        {target.canImport && target.publicItem && onImport && (
          <button
            type="button"
            onClick={() => {
              onImport(target.publicItem!);
              onClose();
            }}
            className="btn-hud-primary w-full min-h-[42px] text-xs font-semibold"
          >
            导入
          </button>
        )}
      </div>
    </BottomSheet>
  );
}

export function TaskPoolView({
  mode = 'all',
  initialVisibilityFilter = 'all',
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
  onJumpQueue,
  onGoDiscover
}: TaskPoolViewProps) {
  const [poolTab, setPoolTab] = useState<'mine' | 'public'>(mode === 'public' ? 'public' : 'mine');
  useEffect(() => {
    if (mode === 'mine' || mode === 'public') setPoolTab(mode);
  }, [mode]);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formDraft, setFormDraft] = useState<TaskDraft>(createInitialDraft);
  const [summaryTarget, setSummaryTarget] = useState<TaskSummaryTarget | null>(null);
  const [visibilityFilter, setVisibilityFilter] =
    useState<TaskVisibilityFilter>(initialVisibilityFilter);
  const [sortKey, setSortKey] = useState<TaskSortKey>(loadSortKey);
  const [discoverQuery, setDiscoverQuery] = useState('');

  const changeSort = (key: TaskSortKey) => {
    setSortKey(key);
    try { localStorage.setItem(SORT_STORAGE_KEY, key); } catch { /* ignore */ }
  };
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
  const isTaskPublic = (t: TaskItem) => !t.sourcePublicId && Boolean(t.isPublic);
  const isTaskImported = (t: TaskItem) => Boolean(t.sourcePublicId);
  const publicCount = tasks.filter(isTaskPublic).length;
  const importedCount = tasks.filter(isTaskImported).length;
  const createdCount = tasks.length - importedCount;
  const filteredTasks =
    visibilityFilter === 'all'
      ? tasks
      : tasks.filter((t) =>
          visibilityFilter === 'public'
            ? isTaskPublic(t)
            : visibilityFilter === 'imported'
              ? isTaskImported(t)
              : !isTaskImported(t)
        );
  const visibleTasks = [...filteredTasks].sort((a, b) => {
    if (sortKey === 'reward') return calcTaskReward(b.ratePerMin, b.minutes) - calcTaskReward(a.ratePerMin, a.minutes);
    if (sortKey === 'added') return b.id - a.id;
    return (b.lastDoneAt ?? 0) - (a.lastDoneAt ?? 0) || b.id - a.id;
  });
  // 发现放全部公开指令，包括自己公开的（卡片上标「已公开」，不可重复导入）。
  const discoverAll = publicTasks;
  const discoverTasks = discoverAll.filter((item) => {
    const q = discoverQuery.trim();
    if (q && !`${item.task.title} ${item.task.desc} ${item.ownerName}`.includes(q)) return false;
    return true;
  });

  const openPublicSummary = (item: PublicTaskRecord, isMine: boolean, isImported: boolean) => {
    const def = item.task;
    const reward = calcTaskReward(def.ratePerMin, def.minutes);
    const minInterval = def.minIntervalMinutes ?? 0;
    setSummaryTarget({
      title: def.title,
      desc: def.desc,
      reward,
      durationLabel: def.minutes > 0 ? `${def.minutes} 分钟` : '即时任务',
      timeLabel: taskTimeWindowsLabel(def),
      dayLabel: weekdaysLabel(def.weekdays),
      intervalLabel: minInterval > 0 ? `≥${formatIntervalLabel(minInterval)}` : '不限间隔',
      ownerName: isMine ? `${item.ownerName}（我）` : item.ownerName,
      media: def.media ?? null,
      publicItem: item,
      canImport: !isMine && !isImported
    });
  };

  const openMineSummary = (task: TaskItem) => {
    const reward = calcTaskReward(task.ratePerMin, task.minutes);
    const minInterval = getTaskMinIntervalMinutes(task);
    const isLinked = Boolean(task.sourcePublicId);
    const isPublic = !isLinked && Boolean(task.isPublic);
    const isCurrent = task.id === currentTaskId;
    const isDeferred = !isCurrent && deferredTaskIds.includes(task.id);
    const cooldownMs = getTaskCooldownRemainingMs(task);
    const stats = taskStatsById.get(task.id);
    const parts: string[] = [];
    if (isCurrent) parts.push('当前执行');
    else if (isDeferred) parts.push('已暂存');
    if (isPublic) parts.push('已公开');
    else if (isLinked) parts.push('已导入');
    else parts.push('私有');
    if (cooldownMs > 0) parts.push(`冷却剩 ${formatCooldownRemaining(cooldownMs)}`);
    parts.push(`今日 ${stats?.todayCount ?? 0} 次 · 累计 ${stats?.totalCount ?? 0} 次`);
    setSummaryTarget({
      title: task.title,
      desc: task.desc,
      reward,
      durationLabel: task.minutes > 0 ? `${task.minutes} 分钟` : '即时任务',
      timeLabel: taskTimeWindowsLabel(task),
      dayLabel: weekdaysLabel(task.weekdays),
      intervalLabel: minInterval > 0 ? `≥${formatIntervalLabel(minInterval)}` : '不限间隔',
      ownerName: task.sourceOwnerName || undefined,
      statusLabel: parts.join(' · '),
      media: task.media ?? null
    });
  };

  return (
    <>
      <div className="space-y-3">
          <div
            className={
              poolTab === 'mine' && mode !== 'all'
                ? 'flex flex-col gap-2.5 pb-1'
                : 'flex items-center justify-between gap-2 pb-1'
            }
          >
            {mode === 'all' ? (
            <div className="inline-flex items-center gap-0.5 bg-panel-sub p-1 rounded-xl border border-line shrink-0" role="tablist" aria-label="指令范围">
              <button
                type="button"
                role="tab"
                aria-selected={poolTab === 'mine'}
                onClick={() => {
                  setOpenSwipeId(null);
                  setPoolTab('mine');
                }}
                className={`min-h-[34px] px-4 py-1 rounded-lg text-xs transition-colors whitespace-nowrap ${
                  poolTab === 'mine'
                    ? 'font-semibold bg-primary text-btn-ink'
                    : 'font-medium text-text-sub hover:text-text-main'
                }`}
              >
                我的
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={poolTab === 'public'}
                onClick={() => {
                  setOpenSwipeId(null);
                  setPoolTab('public');
                  onRefreshPublicTasks();
                }}
                className={`min-h-[34px] px-4 py-1 rounded-lg text-xs transition-colors whitespace-nowrap ${
                  poolTab === 'public'
                    ? 'font-semibold bg-primary text-btn-ink'
                    : 'font-medium text-text-sub hover:text-text-main'
                }`}
              >
                发现
              </button>
            </div>
            ) : poolTab === 'mine' ? (
              <div className="qz-filter qz-filter-wide" role="tablist" aria-label="指令可见范围">
                {(
                  [
                    ['all', '全部', tasks.length],
                    ['private', '我创建', createdCount],
                    ['public', '已公开', publicCount],
                    ['imported', '已导入', importedCount]
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={visibilityFilter === key}
                    onClick={() => {
                      setVisibilityFilter(key);
                      setOpenSwipeId(null);
                    }}
                    className={`qz-filter-item ${visibilityFilter === key ? 'is-active' : ''}`}
                  >
                    {label}
                    <span className="qz-filter-count font-hud tabular-hud">{count}</span>
                  </button>
                ))}
              </div>
            ) : (
              <h2 className="qz-page-title shrink-0">发现</h2>
            )}
            {poolTab === 'mine' ? (
              <button
                type="button"
                onClick={openAddModal}
                className={`btn-hud-primary shrink-0 flex items-center justify-center gap-1.5 font-bold active:scale-[0.98] transition ${
                  mode !== 'all'
                    ? 'w-full min-h-[44px] text-[14px] tracking-[0.22em]'
                    : 'min-h-[38px] px-3.5 text-[13px] tracking-[0.14em]'
                }`}
                aria-label="新增指令"
                title="新增指令"
              >
                <IconPlus className="w-4 h-4" strokeWidth={2.4} />
                新增指令
              </button>
            ) : (
              <div className="flex-1 min-w-0 flex items-center gap-1.5">
                <div className="flex-1 min-w-0 min-h-[38px] rounded-xl bg-panel-sub border border-line px-2.5 flex items-center gap-1.5 focus-within:border-primary">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-3.5 h-3.5 text-text-muted shrink-0"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                  <input
                    type="text"
                    inputMode="search"
                    value={discoverQuery}
                    onChange={(e) => setDiscoverQuery(e.target.value)}
                    placeholder="搜公开指令"
                    aria-label="搜索公开指令"
                    className="w-full min-w-0 bg-transparent text-xs text-text-main placeholder:text-text-muted focus:outline-none"
                  />
                  {discoverQuery && (
                    <button
                      type="button"
                      onClick={() => setDiscoverQuery('')}
                      aria-label="清空搜索"
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-text-muted hover:text-text-main transition"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onRefreshPublicTasks}
                  disabled={publicLoading}
                  className="w-9 h-9 rounded-xl border border-line bg-panel-sub flex items-center justify-center shrink-0 text-text-sub hover:text-glow active:scale-90 transition disabled:opacity-50"
                  aria-label="刷新"
                  title="刷新"
                >
                  <IconRefresh className={`w-4 h-4 ${publicLoading ? 'animate-spin' : ''}`} strokeWidth={2} />
                </button>
              </div>
            )}
          </div>

          {poolTab === 'mine' && mode === 'all' && (
            <div className="flex items-center justify-between gap-2 flex-nowrap">
              <div className="inline-flex items-center gap-0.5 min-w-0 overflow-x-auto no-scrollbar" role="tablist" aria-label="筛选">
                {(
                  [
                    ['all', '全部', tasks.length],
                    ['private', '自建', createdCount],
                    ['public', '公开', publicCount],
                    ['imported', '导入', importedCount]
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={visibilityFilter === key}
                    onClick={() => {
                      setVisibilityFilter(key);
                      setOpenSwipeId(null);
                    }}
                    className={`min-h-[30px] px-2 rounded-lg text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                      visibilityFilter === key
                        ? 'bg-primary/15 text-glow font-semibold'
                        : 'text-text-muted hover:text-text-main'
                    }`}
                  >
                    {label}<span className="font-hud tabular-hud opacity-75 ml-0.5">{count}</span>
                  </button>
                ))}
              </div>
              <select
                value={sortKey}
                onChange={(e) => changeSort(e.target.value as TaskSortKey)}
                aria-label="排序方式"
                className="shrink-0 min-h-[30px] rounded-lg border border-line bg-panel-sub px-2 text-[11px] font-medium text-text-sub focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="recent">最近执行</option>
                <option value="added">最新添加</option>
                <option value="reward">赏金最高</option>
              </select>
            </div>
          )}

          {poolTab === 'public' ? (
            <>
            {publicLoading && publicTasks.length === 0 ? (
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
            ) : discoverTasks.length === 0 ? (
              <div className="text-center text-sm text-text-muted py-10">
                {discoverQuery.trim()
                  ? `没搜到「${discoverQuery.trim()}」，换个词试试`
                  : '暂无可导入的公开指令'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {discoverTasks.map((item) => {
                  const def = item.task;
                  const reward = calcTaskReward(def.ratePerMin, def.minutes);
                  const durText = def.minutes > 0 ? `${def.minutes}m` : '即时';
                  const timeText = taskTimeWindowsLabel(def);
                  const dayText = weekdaysLabel(def.weekdays);
                  const isMine = item.isMine || ownPublicIds.has(item.publicId);
                  const isImported = importedPublicIds.has(item.publicId);
                  const showDesc = isCustomDesc(def.desc);
                  return (
                    <div
                      key={item.publicId}
                      role="button"
                      tabIndex={0}
                      onClick={() => openPublicSummary(item, isMine, isImported)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openPublicSummary(item, isMine, isImported);
                        }
                      }}
                      className="qz-stub flex items-center justify-between gap-2.5 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/65 active:opacity-90 transition-opacity"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <TaskThumb title={def.title} media={def.media} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                            <span className="qz-stub-title truncate min-w-0">{def.title}</span>
                            {isMine && <span className="qz-badge-seal">已公开</span>}
                            {isImported && <span className="qz-badge-imported">已导入</span>}
                          </div>
                          {showDesc && (
                            <p className="text-[12px] text-text-sub truncate mt-0.5">{def.desc.trim()}</p>
                          )}
                          <div className="text-xs text-text-muted mt-0.5 font-hud tabular-hud truncate">
                            {item.ownerName} · {durText} · {timeText} · {dayText}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span className="font-hud tabular-hud text-sm font-bold leading-tight text-positive">
                          +¥{reward}
                        </span>
                        {!isMine && !isImported && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onImportPublicTask(item);
                            }}
                            className="min-h-[26px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary text-btn-ink active:scale-95 transition whitespace-nowrap"
                          >
                            导入
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </>
          ) : !visibleTasks.length ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-sm text-text-muted">
                {visibilityFilter === 'public'
                  ? '还没有公开的指令，左滑任意一条自建指令点「公开」即可发布到发现'
                  : visibilityFilter === 'imported'
                    ? '还没有导入的指令，去发现里收录一条'
                    : visibilityFilter === 'private'
                      ? '还没创建过指令，系统等你下第一道令'
                      : '指令库是空的，创建第一条或去发现导入'}
              </p>
              {visibilityFilter === 'imported' ? (
                <button
                  type="button"
                  onClick={() => {
                    if (onGoDiscover) {
                      onGoDiscover();
                    } else {
                      setPoolTab('public');
                      onRefreshPublicTasks();
                    }
                  }}
                  className="btn-hud-primary min-h-[40px] px-5 text-xs font-bold tracking-[0.18em]"
                >
                  去发现
                </button>
              ) : visibilityFilter !== 'public' ? (
                <button type="button" onClick={openAddModal} className="btn-hud-primary min-h-[40px] px-5 text-xs font-bold tracking-[0.18em]">
                  新增指令
                </button>
              ) : null}
            </div>
          ) : (
          <div
            className="space-y-2.5"
            onClick={() => {
              if (openSwipeId) setOpenSwipeId(null);
            }}
          >
            {visibleTasks.map((task) => {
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
                ...(!isLinked
                  ? [
                      {
                        key: 'visibility',
                        label: isPublic ? '设私有' : '公开',
                        icon: isPublic ? (
                          <IconLock className="w-[15px] h-[15px]" strokeWidth={2.1} />
                        ) : (
                          <IconUnlock className="w-[15px] h-[15px]" strokeWidth={2.1} />
                        ),
                        tone: isPublic ? ('neutral' as const) : ('green' as const),
                        onAction: () => onTogglePublic(task.id)
                      }
                    ]
                  : []),
                {
                  key: 'edit',
                  label: '编辑',
                  icon: <IconEdit className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                  tone: 'blue',
                  onAction: () => openEditModal(task)
                },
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
                <div key={task.id}>
                  <SwipeRow
                    id={rowId}
                    isOpen={openSwipeId === rowId}
                    onOpenChange={setOpenSwipeId}
                    actions={swipeActions}
                    roundedClass="rounded-[16px]"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        if (openSwipeId) {
                          e.stopPropagation();
                          setOpenSwipeId(null);
                          return;
                        }
                        openMineSummary(task);
                      }}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (openSwipeId) {
                            setOpenSwipeId(null);
                            return;
                          }
                          openMineSummary(task);
                        }
                      }}
                      className="qz-stub flex items-center justify-between gap-2.5 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/65"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <TaskThumb title={task.title} media={task.media} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                            <span className="qz-stub-title truncate min-w-0">
                              {task.title}
                            </span>
                            {isPublic && (
                              <span
                                title="已公开"
                                aria-label="已公开"
                                className="inline-flex items-center justify-center shrink-0 text-glow"
                              >
                                <IconUnlock className="w-3.5 h-3.5" strokeWidth={2} />
                              </span>
                            )}
                            {isLinked && (
                              <span
                                title="已导入"
                                aria-label="已导入"
                                className="inline-flex items-center justify-center shrink-0 text-glow/85"
                              >
                                <IconLink className="w-3.5 h-3.5" strokeWidth={2} />
                              </span>
                            )}
                            {cooldownMs > 0 && (
                              <span
                                title={`冷却剩 ${formatCooldownRemaining(cooldownMs)}`}
                                aria-label="冷却中"
                                className="inline-flex items-center justify-center shrink-0 text-amber-500 dark:text-amber-400"
                              >
                                <IconHourglass className="w-3.5 h-3.5" strokeWidth={2} />
                              </span>
                            )}
                            {isCurrent && (
                              <span
                                title="当前执行"
                                aria-label="当前执行"
                                className="inline-flex items-center justify-center shrink-0 text-glow"
                              >
                                <IconPause className="w-3 h-3" strokeWidth={2.3} />
                              </span>
                            )}
                            {isDeferred && (
                              <span
                                title="已暂存"
                                aria-label="已暂存"
                                className="inline-flex items-center justify-center shrink-0 text-text-muted"
                              >
                                <IconPlay className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-text-muted mt-1 font-hud tabular-hud truncate">
                            {timeText} · {dayText} · {durText}
                            {minInterval > 0 ? ` · 间隔≥${formatIntervalLabel(minInterval)}` : ''}
                            {cooldownMs > 0 ? ` · 冷却剩 ${formatCooldownRemaining(cooldownMs)}` : ''}
                            {(taskStatsById.get(task.id)?.todayCount ?? 0) > 0
                              ? ` · 今日 ${taskStatsById.get(task.id)?.todayCount} 次`
                              : ` · 完成 ${taskStatsById.get(task.id)?.totalCount ?? 0} 次`}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span className="font-hud tabular-hud text-sm font-bold leading-tight text-positive">
                          +¥{reward}
                        </span>
                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (openSwipeId) setOpenSwipeId(null);
                              onJumpQueue(task.id);
                            }}
                            aria-label={isDeferred ? `切回执行 ${task.title}` : `插队执行 ${task.title}`}
                            className="inline-flex items-center gap-0.5 min-h-[26px] px-2 py-0.5 rounded-full text-[11px] font-semibold border border-primary/40 bg-primary/12 text-glow hover:bg-primary/20 active:scale-95 transition whitespace-nowrap"
                          >
                            <IconBolt className="w-3 h-3" strokeWidth={2.2} />
                            <span>{isDeferred ? '切回' : '插队'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </SwipeRow>
                </div>
              );
            })}
          </div>
          )}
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
        autoFocusTitle={modalMode === 'add'}
        onChange={setFormDraft}
        onUploadMedia={onUploadMedia}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </>
  );
}
