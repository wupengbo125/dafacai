import { describe, expect, it } from 'vitest';
import {
  completeDirectiveTimer,
  computeTimerView,
  formatCountdownSeconds,
  pauseDirectiveTimer,
  resolveTaskTimer,
  startDirectiveTimer,
  toggleDirectiveTimer
} from './directive-timer';

const T0 = 1_700_000_000_000;

describe('directive-timer pure transitions', () => {
  it('formats countdown seconds as MM:SS', () => {
    expect(formatCountdownSeconds(0)).toBe('00:00');
    expect(formatCountdownSeconds(65)).toBe('01:05');
    expect(formatCountdownSeconds(1200)).toBe('20:00');
  });

  it('ignores mismatched taskId or totalSec timers', () => {
    const timer = startDirectiveTimer(10, 600, 600, T0)!;
    expect(resolveTaskTimer(timer, 10, 600)).toEqual(timer);
    expect(resolveTaskTimer(timer, 11, 600)).toBeNull();
    expect(resolveTaskTimer(timer, 10, 900)).toBeNull();
  });

  it('transitions start -> pause -> resume -> complete -> restart cleanly', () => {
    const started = toggleDirectiveTimer(null, 10, 600, T0)!;
    expect(started.endsAt).toBe(T0 + 600_000);

    const midView = computeTimerView(started, 600, T0 + 120_000);
    expect(midView.running).toBe(true);
    expect(midView.secondsLeft).toBe(480);
    expect(midView.buttonLabel).toBe('暂停');
    expect(midView.isDone).toBe(false);

    const paused = pauseDirectiveTimer(started, T0 + 120_000);
    expect(paused.endsAt).toBeNull();
    expect(paused.remaining).toBe(480);
    expect(computeTimerView(paused, 600, T0 + 200_000).buttonLabel).toBe('继续');

    const resumed = toggleDirectiveTimer(paused, 10, 600, T0 + 200_000)!;
    expect(resumed.endsAt).toBe(T0 + 200_000 + 480_000);

    const doneView = computeTimerView(resumed, 600, T0 + 200_000 + 480_000);
    expect(doneView.secondsLeft).toBe(0);
    expect(doneView.isDone).toBe(true);

    const finished = completeDirectiveTimer(resumed);
    expect(finished).toEqual({ taskId: 10, totalSec: 600, remaining: 0, endsAt: null });
    expect(computeTimerView(finished, 600, T0 + 999_000).buttonLabel).toBe('重来');

    const restarted = toggleDirectiveTimer(finished, 10, 600, T0 + 999_000)!;
    expect(restarted.remaining).toBe(600);
    expect(restarted.endsAt).toBe(T0 + 999_000 + 600_000);
  });
});
