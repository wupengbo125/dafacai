'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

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
import { BottomSheet } from '@/components/BottomSheet';
import { useModalEffects } from '@/components/useModalEffects';
import { TaskMediaStage, isBuiltinTaskDemoUrl } from '@/components/TaskMediaStage';
import { useResolvedMediaUrl } from '@/lib/assets';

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
  onTogglePin?: (id: number) => void;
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

/** 发现分类：按标题关键词粗分，不做算法假装。 */
function discoverCategory(title: string, desc: string): string {
  const text = `${title} ${desc}`;
  if (/臀|站桩|踮脚|提踵|甩手|静蹲|深蹲|俯卧撑|开合跳|跑|走|拉伸|健身|运动|瑜伽|平板/.test(text)) return '健身';
  if (/睡|起床|作息|早起|午休|熬夜/.test(text)) return '作息';
  if (/读|书|学习|背|写|练字|英语|复盘|冥想|专注/.test(text)) return '学习';
  return '其他';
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
  return Math.min(1000, Math.max(1, Math.round(n)));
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
        value={draft.title}
        onChange={(e) => onChange({ ...draft, title: e.target.value.slice(0, 36) })}
        placeholder={titlePlaceholder || '指令名称'}
        autoFocus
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
          <div className={`w-11 h-11 rounded-lg overflow-hidden border border-line shrink-0 flex items-center justify-center ${isBuiltinTaskDemoUrl(draft.mediaUrl) ? 'task-media-paper' : 'bg-panel-sub/60'}`}>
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
                  accept="image/gif,image/webp"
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
    <BottomSheet
      title={title}
      subtitle={itemId != null ? `指令 #${itemId}` : '系统将按时派发，完成得赏金'}
      fullHeight
      onClose={onClose}
    >
        <form onSubmit={onSubmit} className="space-y-3 pb-2">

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
    </BottomSheet>
  );
}

function taskAvatarChar(title: string): string {
  const trimmed = title.trim();
  const cjkOrAlpha = trimmed.match(/[\u4e00-\u9fffA-Za-z]/);
  if (cjkOrAlpha) return cjkOrAlpha[0].toUpperCase();
  return trimmed.slice(0, 1) || '令';
}

const IconSparklePin = () => (
  <svg viewBox="0 0 20 20" className="w-4 h-4 text-glow" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12.5 3.5L16.5 7.5L12 12L12.5 15L9.5 12L5.5 16L4 14.5L8 10.5L5 7.5L8 8L12.5 3.5Z" />
  </svg>
);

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
  if (!target) return null;

  return (
    <BottomSheet title={target.title} onClose={onClose}>
      <div className="space-y-4 pb-2">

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
  onTogglePin,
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
  const [menuTask, setMenuTask] = useState<TaskItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const longPressFired = useRef(false);
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [discoverCat, setDiscoverCat] = useState('全部');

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
  // 置顶（≤4）恒在前，其余按所选排序；选择被记住。
  const visibleTasks = [...filteredTasks].sort((a, b) => {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
    if (sortKey === 'reward') return calcTaskReward(b.ratePerMin, b.minutes) - calcTaskReward(a.ratePerMin, a.minutes);
    if (sortKey === 'added') return b.id - a.id;
    return (b.lastDoneAt ?? 0) - (a.lastDoneAt ?? 0) || b.id - a.id;
  });
  // 发现放全部公开指令，包括自己公开的（卡片上标「我的公开指令」，不可重复导入）。
  const discoverAll = publicTasks;
  const discoverCats = ['全部', '健身', '学习', '作息', '其他'];
  const discoverTasks = discoverAll.filter((item) => {
    if (discoverCat !== '全部' &&
        discoverCategory(item.task.title, item.task.desc) !== discoverCat) return false;
    const q = discoverQuery.trim();
    if (q && !`${item.task.title} ${item.task.desc} ${item.ownerName}`.includes(q)) return false;
    return true;
  });

  return (
    <>
      <div className="hud-frame-wrap">
        <div className="hud-frame-body p-4 space-y-3">
          <div
            className={
              poolTab === 'mine' && mode !== 'all'
                ? 'flex flex-col gap-2.5 pb-1'
                : 'flex items-center justify-between gap-2 pb-1'
            }
          >
            {mode === 'all' ? (
            <div className="inline-flex items-center gap-0.5 bg-panel-sub p-1 rounded-xl border border-line" role="tablist" aria-label="指令范围">
              <button
                type="button"
                role="tab"
                aria-selected={poolTab === 'mine'}
                onClick={() => {
                  setOpenSwipeId(null);
                  setPoolTab('mine');
                }}
                className={`min-h-[34px] px-4 py-1 rounded-lg text-xs transition-colors ${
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
                className={`min-h-[34px] px-4 py-1 rounded-lg text-xs transition-colors ${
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
              <h2 className="qz-page-title">发现 · 公开指令</h2>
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
              <button
                type="button"
                onClick={onRefreshPublicTasks}
                disabled={publicLoading}
                className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center shrink-0 text-glow hover:bg-panel-sub active:scale-90 transition disabled:opacity-50"
                aria-label="刷新"
                title="刷新"
              >
                <IconRefresh className={`w-4 h-4 ${publicLoading ? 'animate-spin' : ''}`} strokeWidth={2} />
              </button>
            )}
          </div>

          {poolTab === 'mine' && mode === 'all' && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1" role="tablist" aria-label="筛选">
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
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] transition-colors ${
                      visibilityFilter === key
                        ? 'bg-primary/15 text-glow font-semibold'
                        : 'text-text-muted hover:text-text-main'
                    }`}
                  >
                    {label} <span className="font-hud tabular-hud opacity-80">{count}</span>
                  </button>
                ))}
              </div>
              <div className="inline-flex items-center gap-0.5 bg-panel-sub p-0.5 rounded-lg border border-line" role="tablist" aria-label="排序方式">
                {([['recent', '最近'], ['added', '最新'], ['reward', '赏金']] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={sortKey === key}
                    onClick={() => changeSort(key)}
                    className={`min-h-[28px] px-2 rounded-md text-[11px] whitespace-nowrap transition-colors ${
                      sortKey === key ? 'font-semibold bg-primary text-btn-ink' : 'text-text-sub hover:text-text-main'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {poolTab === 'public' ? (
            <>
            <div className="space-y-2.5">
              <input
                type="search"
                value={discoverQuery}
                onChange={(e) => setDiscoverQuery(e.target.value)}
                placeholder="搜指令、动作或宿主"
                aria-label="搜索公开指令"
                className="qz-search-input"
              />
              <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="发现分类">
                {discoverCats.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={discoverCat === cat}
                    onClick={() => setDiscoverCat(cat)}
                    className={`min-h-[32px] px-3 rounded-full text-xs border transition-colors ${
                      discoverCat === cat
                        ? 'border-primary bg-primary/15 text-glow font-bold'
                        : 'border-line bg-panel-sub text-text-muted hover:text-text-main'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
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
              <div className="space-y-3">
                {discoverTasks.map((item) => {
                  const def = item.task;
                  const reward = calcTaskReward(def.ratePerMin, def.minutes);
                  const durText = def.minutes > 0 ? `${def.minutes} 分钟` : '即时';
                  const timeText = taskTimeWindowsLabel(def);
                  const dayText = weekdaysLabel(def.weekdays);
                  const isMine = item.isMine || ownPublicIds.has(item.publicId);
                  const isImported = importedPublicIds.has(item.publicId);
                  return (
                    <article key={item.publicId} className="qz-discover-card">
                      <div className="flex items-start gap-3">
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
                          className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer active:opacity-85 transition-opacity"
                        >
                          <TaskThumb title={def.title} media={def.media} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <h3 className="qz-discover-title min-w-0 flex-1 truncate">{def.title}</h3>
                              <span className="qz-discover-reward font-hud tabular-hud shrink-0">+¥{reward}</span>
                            </div>
                            {def.desc && (
                              <p className="text-[12px] text-text-sub leading-snug mt-1 line-clamp-2">{def.desc}</p>
                            )}
                            <div className="text-[11px] text-text-muted mt-1.5 font-hud tabular-hud truncate">
                              {item.ownerName} · {durText} · {timeText} · {dayText}
                            </div>
                          </div>
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-line">
                        <span className="text-[11px] text-text-muted whitespace-nowrap">
                          {isMine ? '我公开的指令' : isImported ? '已收录到我的指令' : '点卡片查看详情'}
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          {isMine ? (
                            <span className="text-xs text-text-muted font-medium">已公开</span>
                          ) : isImported ? (
                            <span className="text-xs text-positive font-semibold">已导入</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onImportPublicTask(item)}
                              className="btn-hud-primary min-h-[36px] px-4 text-xs font-semibold active:scale-95 transition"
                            >
                              导入
                            </button>
                          )}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            </>
          ) : !visibleTasks.length ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-sm text-text-muted">
                {visibilityFilter === 'public'
                  ? '还没有公开的指令，点右侧「⋯」或长按一条选「公开到发现」'
                  : visibilityFilter === 'imported'
                    ? '还没有导入的指令，去发现里收录一条'
                    : visibilityFilter === 'private'
                      ? '还没创建过指令，系统等你下第一道令'
                      : '指令库是空的，创建第一条或去发现导入'}
              </p>
              {visibilityFilter === 'imported' && onGoDiscover ? (
                <button type="button" onClick={onGoDiscover} className="btn-hud-primary min-h-[40px] px-5 text-xs font-bold tracking-[0.18em]">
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
                ...(onTogglePin
                  ? [
                      {
                        key: 'pin',
                        label: task.pinned ? '取消置顶' : '置顶',
                        icon: <IconBolt className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                        tone: 'amber' as const,
                        onAction: () => onTogglePin(task.id)
                      }
                    ]
                  : []),
                ...(!isCurrent
                  ? [
                      {
                        key: 'jump',
                        label: isDeferred ? '切回' : '插队',
                        icon: <IconBolt className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                        tone: 'green' as const,
                        onAction: () => onJumpQueue(task.id)
                      }
                    ]
                  : [])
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
                      onClick={(e) => {
                        if (longPressFired.current) {
                          longPressFired.current = false;
                          e.stopPropagation();
                          return;
                        }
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
                      onPointerDown={(e) => {
                        longPressFired.current = false;
                        const startX = e.clientX;
                        const startY = e.clientY;
                        const el = e.currentTarget;
                        el.dataset.lpX = String(startX);
                        el.dataset.lpY = String(startY);
                        if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
                        longPressTimer.current = window.setTimeout(() => {
                          longPressFired.current = true;
                          setConfirmDeleteId(null);
                          setMenuTask(task);
                        }, 520);
                      }}
                      onPointerMove={(e) => {
                        if (!longPressTimer.current) return;
                        const sx = Number(e.currentTarget.dataset.lpX || 0);
                        const sy = Number(e.currentTarget.dataset.lpY || 0);
                        if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) {
                          window.clearTimeout(longPressTimer.current);
                          longPressTimer.current = null;
                        }
                      }}
                      onPointerUp={() => {
                        if (longPressTimer.current) {
                          window.clearTimeout(longPressTimer.current);
                          longPressTimer.current = null;
                        }
                      }}
                      onPointerCancel={() => {
                        if (longPressTimer.current) {
                          window.clearTimeout(longPressTimer.current);
                          longPressTimer.current = null;
                        }
                      }}
                      onPointerLeave={() => {
                        if (longPressTimer.current) {
                          window.clearTimeout(longPressTimer.current);
                          longPressTimer.current = null;
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setConfirmDeleteId(null);
                        setMenuTask(task);
                      }}
                      className="qz-stub flex items-center justify-between gap-2 cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <TaskThumb title={task.title} media={task.media} />
                        <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                          <span className="qz-stub-title truncate min-w-0">
                            {task.title}
                          </span>
                          {task.pinned && <span className="qz-badge-pin">置顶</span>}
                          {isPublic && <span className="qz-badge-seal">公开</span>}
                          {isLinked && (
                            <span className="qz-badge-imported">
                              <IconLink className="w-3 h-3" strokeWidth={2} />
                              导入
                            </span>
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
                        </div>
                        <div className="text-xs text-text-muted mt-1 font-hud tabular-hud truncate">
                          +¥{reward} · {timeText} · {dayText} · {durText}
                          {minInterval > 0 ? ` · 间隔≥${formatIntervalLabel(minInterval)}` : ''}
                          {cooldownMs > 0 ? ` · 冷却剩 ${formatCooldownRemaining(cooldownMs)}` : ''}
                          {(taskStatsById.get(task.id)?.todayCount ?? 0) > 0
                            ? ` · 今日 ${taskStatsById.get(task.id)?.todayCount} 次`
                            : ` · 完成 ${taskStatsById.get(task.id)?.totalCount ?? 0} 次`}
                        </div>
                        </div>
                      </div>

                      <span className="flex items-center gap-1 shrink-0">
                        {!isCurrent && (
                          <button
                            type="button"
                            aria-label={`插队「${task.title}」`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpQueue(task.id);
                            }}
                            onPointerDown={(e) => e.stopPropagation()}
                            className="qz-exec-btn"
                          >
                            插队
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`管理「${task.title}」`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(null);
                            setMenuTask(task);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          className="qz-more-btn"
                        >
                          ⋯
                        </button>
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

      {menuTask && (
        <BottomSheet
          title={menuTask.title}
          subtitle={`+¥${calcTaskReward(menuTask.ratePerMin, menuTask.minutes)} · ${menuTask.minutes > 0 ? `${menuTask.minutes} 分钟` : '即时'}${menuTask.sourcePublicId ? ' · 已导入' : menuTask.isPublic ? ' · 已公开' : ' · 私有'}`}
          onClose={() => setMenuTask(null)}
        >
          <div className="px-2 pb-2">
            {onTogglePin && (
              <button type="button" className="qz-menu-row" onClick={() => { onTogglePin(menuTask.id); setMenuTask(null); }}>
                <IconSparklePin /> {menuTask.pinned ? '取消置顶' : '置顶（最多 4 条）'}
              </button>
            )}
            {!menuTask.sourcePublicId && (
              <>
                <button type="button" className="qz-menu-row" onClick={() => { onTogglePublic(menuTask.id); setMenuTask(null); }}>
                  {menuTask.isPublic ? <IconLock className="w-4 h-4" /> : <IconUnlock className="w-4 h-4" />}
                  {menuTask.isPublic ? '改为私有（从发现下架）' : '公开到发现'}
                </button>
                <button type="button" className="qz-menu-row" onClick={() => { const t = menuTask; setMenuTask(null); openEditModal(t); }}>
                  <IconEdit className="w-4 h-4" /> 编辑指令
                </button>
              </>
            )}
            {confirmDeleteId === menuTask.id ? (
              <button
                type="button"
                className="qz-menu-row is-danger font-bold"
                onClick={() => { onDeleteTask(menuTask.id); setMenuTask(null); setConfirmDeleteId(null); }}
              >
                <IconTrash className="w-4 h-4" /> 确认{menuTask.sourcePublicId ? '移除' : '删除'}，不可恢复
              </button>
            ) : (
              <button type="button" className="qz-menu-row is-danger" onClick={() => setConfirmDeleteId(menuTask.id)}>
                <IconTrash className="w-4 h-4" /> {menuTask.sourcePublicId ? '移除这条导入' : '删除指令'}
              </button>
            )}
          </div>
        </BottomSheet>
      )}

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
