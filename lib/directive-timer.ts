import type { TimerState } from './host-domain';

export const PREP_COUNTDOWN_SECONDS = 10;
export const MIN_DURATION_MINUTES = 1;
export const MAX_DURATION_MINUTES = 120;

export function clampDurationMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return MIN_DURATION_MINUTES;
  return Math.max(MIN_DURATION_MINUTES, Math.min(MAX_DURATION_MINUTES, Math.round(minutes)));
}

export interface TimerViewModel {
  isPrepping: boolean;
  prepSecondsLeft: number;
  running: boolean;
  secondsLeft: number;
  progressRatio: number;
  buttonLabel: '暂停' | '重来' | '继续' | '开始计时';
  canReset: boolean;
  isDone: boolean;
  canComplete: boolean;
}

export function formatCountdownSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function resolveTaskTimer(
  timer: TimerState | null,
  taskId: number | null,
  totalSec: number
): TimerState | null {
  if (!taskId || !timer) return null;
  if (timer.taskId !== taskId) return null;
  // Allow per-run custom durations (positive integer totalSec) when the task itself is timed
  if (totalSec <= 0 || timer.totalSec <= 0) return null;
  return timer;
}

export function computeTimerView(
  timer: TimerState | null,
  totalSec: number,
  nowMs: number
): TimerViewModel {
  const safeTotal = Math.max(0, totalSec);
  const prepEndsAt =
    timer && timer.endsAt && typeof timer.prepEndsAt === 'number' && Number.isFinite(timer.prepEndsAt)
      ? timer.prepEndsAt
      : null;
  const isPrepping = Boolean(prepEndsAt !== null && nowMs < prepEndsAt);
  const prepSecondsLeft =
    isPrepping && prepEndsAt !== null ? Math.max(0, Math.ceil((prepEndsAt - nowMs) / 1000)) : 0;
  const running = Boolean(timer && timer.endsAt && !isPrepping);
  const secondsLeft = timer
    ? isPrepping
      ? safeTotal
      : timer.endsAt
        ? Math.max(0, Math.min(safeTotal, Math.ceil((timer.endsAt - nowMs) / 1000)))
        : Math.max(0, timer.remaining)
    : safeTotal;
  const progressRatio = safeTotal > 0 ? Math.max(0, Math.min(1, secondsLeft / safeTotal)) : 1;
  const buttonLabel: TimerViewModel['buttonLabel'] = running
    ? '暂停'
    : secondsLeft === 0
      ? '重来'
      : secondsLeft < safeTotal
        ? '继续'
        : '开始计时';

  return {
    isPrepping,
    prepSecondsLeft,
    running,
    secondsLeft,
    progressRatio,
    buttonLabel,
    canReset: Boolean(timer),
    isDone: running && secondsLeft === 0,
    canComplete: safeTotal === 0 || (!isPrepping && secondsLeft === 0)
  };
}

export function startDirectiveTimer(
  taskId: number,
  totalSec: number,
  fromSec: number,
  nowMs: number
): TimerState | null {
  if (fromSec <= 0 || totalSec <= 0) return null;
  return {
    taskId,
    totalSec,
    remaining: fromSec,
    endsAt: nowMs + fromSec * 1000
  };
}

export function startDirectiveTimerWithPrep(
  taskId: number,
  totalSec: number,
  nowMs: number,
  prepSeconds: number = PREP_COUNTDOWN_SECONDS
): TimerState | null {
  if (totalSec <= 0) return null;
  const safePrep = Math.max(0, prepSeconds);
  if (safePrep === 0) {
    return startDirectiveTimer(taskId, totalSec, totalSec, nowMs);
  }
  const prepEndsAt = nowMs + safePrep * 1000;
  return {
    taskId,
    totalSec,
    remaining: totalSec,
    prepEndsAt,
    endsAt: prepEndsAt + totalSec * 1000
  };
}

export function pauseDirectiveTimer(timer: TimerState, nowMs: number): TimerState {
  const view = computeTimerView(timer, timer.totalSec, nowMs);
  return {
    taskId: timer.taskId,
    totalSec: timer.totalSec,
    remaining: view.secondsLeft,
    endsAt: null
  };
}

export function completeDirectiveTimer(timer: TimerState): TimerState {
  return {
    taskId: timer.taskId,
    totalSec: timer.totalSec,
    remaining: 0,
    endsAt: null
  };
}

export function toggleDirectiveTimer(
  timer: TimerState | null,
  taskId: number,
  totalSec: number,
  nowMs: number
): TimerState | null {
  const view = computeTimerView(timer, totalSec, nowMs);
  if (view.running && timer) {
    return pauseDirectiveTimer(timer, nowMs);
  }
  const fromSec = view.secondsLeft === 0 ? totalSec : view.secondsLeft;
  return startDirectiveTimer(taskId, totalSec, fromSec, nowMs);
}

export function didCrossMidpoint(
  prevSec: number | null,
  currentSec: number,
  totalSec: number
): boolean {
  if (prevSec === null || totalSec < 2 || currentSec <= 0) return false;
  const midpointSec = Math.floor(totalSec / 2);
  return prevSec > midpointSec && currentSec <= midpointSec;
}

export function overrideDirectiveTimer(
  timer: TimerState | null,
  taskId: number,
  nextTotalSec: number,
  nowMs: number
): TimerState | null {
  const safeTotal = Math.round(nextTotalSec);
  if (safeTotal <= 0 || !timer) return null;
  const view = computeTimerView(timer, timer.totalSec, nowMs);
  if (view.isPrepping && timer.prepEndsAt) {
    return {
      taskId,
      totalSec: safeTotal,
      remaining: safeTotal,
      prepEndsAt: timer.prepEndsAt,
      endsAt: timer.prepEndsAt + safeTotal * 1000
    };
  }
  if (view.running) {
    return {
      taskId,
      totalSec: safeTotal,
      remaining: safeTotal,
      endsAt: nowMs + safeTotal * 1000
    };
  }
  return {
    taskId,
    totalSec: safeTotal,
    remaining: safeTotal,
    endsAt: null
  };
}

export interface DurationOverride {
  taskId: number;
  sec: number;
}

export interface EffectiveDuration {
  totalSec: number;
  hasCustomOverride: boolean;
}

export function resolveEffectiveTotalSec(
  timer: TimerState | null,
  taskId: number | null,
  defaultTotalSec: number,
  customOverride: DurationOverride | null
): EffectiveDuration {
  const safeDefault = Math.max(0, defaultTotalSec);
  if (timer) {
    return { totalSec: timer.totalSec, hasCustomOverride: false };
  }
  if (
    taskId !== null &&
    customOverride &&
    customOverride.taskId === taskId &&
    customOverride.sec > 0
  ) {
    return { totalSec: customOverride.sec, hasCustomOverride: customOverride.sec !== safeDefault };
  }
  return { totalSec: safeDefault, hasCustomOverride: false };
}

export function nextDurationOverride(
  taskId: number,
  defaultTotalSec: number,
  nextTotalSec: number
): DurationOverride | null {
  const safeDefault = Math.max(0, defaultTotalSec);
  const safeNext = Math.max(0, Math.round(nextTotalSec));
  if (safeNext <= 0 || safeNext === safeDefault) return null;
  return { taskId, sec: safeNext };
}

export type TimerCue =
  | 'prep_tick'
  | 'prep_complete_start'
  | 'midpoint'
  | 'countdown_tick'
  | 'timer_done';

export interface TimerCueSnapshot {
  isPrepping: boolean;
  prepSecondsLeft: number;
  running: boolean;
  secondsLeft: number;
  totalSec: number;
  isDone: boolean;
}

export function toTimerCueSnapshot(timerView: TimerViewModel, totalSec: number): TimerCueSnapshot {
  return {
    isPrepping: timerView.isPrepping,
    prepSecondsLeft: timerView.prepSecondsLeft,
    running: timerView.running,
    secondsLeft: timerView.secondsLeft,
    totalSec,
    isDone: timerView.isDone
  };
}

export function detectTimerCues(
  prev: TimerCueSnapshot | null,
  next: TimerCueSnapshot
): TimerCue[] {
  const cues: TimerCue[] = [];

  if (next.isDone && (!prev || !prev.isDone)) {
    cues.push('timer_done');
  }

  if (!prev) {
    return cues;
  }

  if (next.isPrepping) {
    if (
      prev.isPrepping &&
      next.prepSecondsLeft !== prev.prepSecondsLeft &&
      next.prepSecondsLeft > 0
    ) {
      cues.push('prep_tick');
    }
    return cues;
  }

  if (prev.isPrepping && next.running) {
    cues.push('prep_complete_start');
  }

  if (!next.running) {
    return cues;
  }

  const prevMainSec = prev.running && !prev.isPrepping ? prev.secondsLeft : null;
  if (didCrossMidpoint(prevMainSec, next.secondsLeft, next.totalSec)) {
    cues.push('midpoint');
  } else if (
    prevMainSec !== null &&
    next.secondsLeft !== prevMainSec &&
    next.secondsLeft >= 1 &&
    next.secondsLeft <= 3
  ) {
    cues.push('countdown_tick');
  }

  return cues;
}

export type DirectivePrimaryActionKind =
  | 'skip_prep'
  | 'start_fresh'
  | 'complete'
  | 'toggle';

export type DirectiveSecondaryActionKind =
  | 'cancel_prep'
  | 'reset'
  | 'cancel_queue_jump'
  | 'reroll';

export interface DirectiveActionInput {
  hasTimer: boolean;
  totalSec: number;
  timerView: TimerViewModel;
  completeLabel: string;
  canCancelQueueJump?: boolean;
  hasDeferredTask?: boolean;
  rerollCount?: number;
  rerollMax?: number;
  nextRerollCost?: number;
}

export interface DirectiveActionState {
  needsStartFirst: boolean;
  isReadyToComplete: boolean;
  isCountingDown: boolean;
  isPaused: boolean;
  primaryActionKind: DirectivePrimaryActionKind;
  primaryText: string;
  primaryIcon: 'bolt' | 'clock';
  secondaryActionKind: DirectiveSecondaryActionKind;
  secondaryLabel: string;
  secondaryDisabled: boolean;
  showAdjustDuration: boolean;
  showReset: boolean;
}

export function deriveDirectiveActions(input: DirectiveActionInput): DirectiveActionState {
  const {
    hasTimer,
    totalSec,
    timerView,
    completeLabel,
    canCancelQueueJump = false,
    hasDeferredTask = false,
    rerollCount = 0,
    rerollMax = 0,
    nextRerollCost = 0
  } = input;

  const isPrepping = timerView.isPrepping;
  const needsStartFirst = totalSec > 0 && !hasTimer;
  const isReadyToComplete = !needsStartFirst && !isPrepping && timerView.canComplete;
  const isCountingDown = Boolean(hasTimer && !isPrepping && !timerView.canComplete);
  const isPaused = Boolean(hasTimer && !isPrepping && !timerView.running && timerView.secondsLeft > 0);
  const rerollExhausted = rerollCount >= rerollMax;

  const primaryActionKind: DirectivePrimaryActionKind = isPrepping
    ? 'skip_prep'
    : needsStartFirst
      ? 'start_fresh'
      : timerView.canComplete
        ? 'complete'
        : 'toggle';

  const primaryText = isPrepping
    ? '立即开始'
    : needsStartFirst
      ? '开始任务'
      : timerView.canComplete
        ? completeLabel
        : timerView.running
          ? '暂停'
          : '继续';

  let secondaryActionKind: DirectiveSecondaryActionKind;
  let secondaryLabel: string;
  let secondaryDisabled = false;

  if (isPrepping) {
    secondaryActionKind = 'cancel_prep';
    secondaryLabel = '取消';
  } else if (isCountingDown && timerView.canReset) {
    secondaryActionKind = 'reset';
    secondaryLabel = '重置';
  } else if (canCancelQueueJump) {
    secondaryActionKind = 'cancel_queue_jump';
    secondaryLabel = hasDeferredTask ? '插队中 · 退回原任务' : '插队中 · 结束插队';
  } else {
    secondaryActionKind = 'reroll';
    secondaryDisabled = rerollExhausted;
    secondaryLabel = rerollExhausted
      ? `今日换签已用完（${rerollMax}/${rerollMax}）`
      : nextRerollCost === 0
        ? `换一条 · 免费（${rerollCount}/${rerollMax}）`
        : `换一条 · 扣 ¥${nextRerollCost}（${rerollCount}/${rerollMax}）`;
  }

  return {
    needsStartFirst,
    isReadyToComplete,
    isCountingDown,
    isPaused,
    primaryActionKind,
    primaryText,
    primaryIcon: isReadyToComplete ? 'bolt' : 'clock',
    secondaryActionKind,
    secondaryLabel,
    secondaryDisabled,
    showAdjustDuration: isPaused,
    showReset: timerView.canReset
  };
}

