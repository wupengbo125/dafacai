import type { TimerState } from './host-domain';

export const PREP_COUNTDOWN_SECONDS = 10;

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

export function parseMinutesInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return null;
  const sec = Math.round(num * 60);
  if (sec < 1 || sec > 24 * 60 * 60) return null;
  return sec;
}

export function overrideDirectiveTimer(
  timer: TimerState | null,
  taskId: number,
  nextTotalSec: number,
  nowMs: number
): TimerState | null {
  const safeTotal = Math.round(nextTotalSec);
  if (safeTotal <= 0) return null;
  if (!timer) {
    return {
      taskId,
      totalSec: safeTotal,
      remaining: safeTotal,
      endsAt: null
    };
  }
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
