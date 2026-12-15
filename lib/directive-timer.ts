import type { TimerState } from './host-domain';

export const PREP_COUNTDOWN_SECONDS = 10;

export interface TimerViewModel {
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
  if (timer.taskId !== taskId || timer.totalSec !== totalSec) return null;
  return timer;
}

export function computeTimerView(
  timer: TimerState | null,
  totalSec: number,
  nowMs: number
): TimerViewModel {
  const safeTotal = Math.max(0, totalSec);
  const running = Boolean(timer && timer.endsAt);
  const secondsLeft = timer
    ? timer.endsAt
      ? Math.max(0, Math.ceil((timer.endsAt - nowMs) / 1000))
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
    running,
    secondsLeft,
    progressRatio,
    buttonLabel,
    canReset: Boolean(timer),
    isDone: running && secondsLeft === 0,
    canComplete: safeTotal === 0 || secondsLeft === 0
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

export function pauseDirectiveTimer(timer: TimerState, nowMs: number): TimerState {
  const view = computeTimerView(timer, timer.totalSec, nowMs);
  return {
    ...timer,
    remaining: view.secondsLeft,
    endsAt: null
  };
}

export function completeDirectiveTimer(timer: TimerState): TimerState {
  return {
    ...timer,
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
