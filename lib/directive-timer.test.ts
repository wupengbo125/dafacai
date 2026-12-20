import { describe, expect, it } from 'vitest';
import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  PREP_COUNTDOWN_SECONDS,
  clampDurationMinutes,
  completeDirectiveTimer,
  computeTimerView,
  didCrossMidpoint,
  formatCountdownSeconds,
  overrideDirectiveTimer,
  pauseDirectiveTimer,
  resolveTaskTimer,
  startDirectiveTimer,
  startDirectiveTimerWithPrep,
  toggleDirectiveTimer
} from './directive-timer';

const T0 = 1_700_000_000_000;

describe('directive-timer pure transitions', () => {
  it('formats countdown seconds as MM:SS', () => {
    expect(formatCountdownSeconds(0)).toBe('00:00');
    expect(formatCountdownSeconds(65)).toBe('01:05');
    expect(formatCountdownSeconds(1200)).toBe('20:00');
  });

  it('preserves per-run custom totalSec while ignoring mismatched taskId or untimed tasks', () => {
    const timer = startDirectiveTimer(10, 600, 600, T0)!;
    expect(resolveTaskTimer(timer, 10, 600)).toEqual(timer);
    expect(resolveTaskTimer(timer, 11, 600)).toBeNull();
    expect(resolveTaskTimer(timer, 10, 900)).toEqual(timer);
    expect(resolveTaskTimer(timer, 10, 0)).toBeNull();
  });

  it('locks completion until timed countdown reaches zero, while allowing untimed tasks', () => {
    expect(PREP_COUNTDOWN_SECONDS).toBe(10);

    // Untimed task (totalSec = 0) can be completed immediately
    const untimed = computeTimerView(null, 0, T0);
    expect(untimed.canComplete).toBe(true);

    // Idle timed task cannot be completed
    const idle = computeTimerView(null, 600, T0);
    expect(idle.canComplete).toBe(false);
    expect(idle.canReset).toBe(false);

    // Running timed task cannot be completed before reaching 00:00
    const started = toggleDirectiveTimer(null, 10, 600, T0)!;
    expect(computeTimerView(started, 600, T0 + 120_000).canComplete).toBe(false);

    // Paused timed task with remaining time cannot be completed
    const paused = pauseDirectiveTimer(started, T0 + 120_000);
    expect(computeTimerView(paused, 600, T0 + 200_000).canComplete).toBe(false);

    // Finished timed task (00:00) unlocks completion
    const doneView = computeTimerView(started, 600, T0 + 600_000);
    expect(doneView.isDone).toBe(true);
    expect(doneView.canComplete).toBe(true);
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
    expect(computeTimerView(finished, 600, T0 + 999_000).canComplete).toBe(true);

    const restarted = toggleDirectiveTimer(finished, 10, 600, T0 + 999_000)!;
    expect(restarted.remaining).toBe(600);
    expect(restarted.endsAt).toBe(T0 + 999_000 + 600_000);
  });

  it('persists prepEndsAt + endsAt so backgrounding during 10s prep never loses elapsed time', () => {
    const timer = startDirectiveTimerWithPrep(10, 600, T0)!;
    expect(timer.prepEndsAt).toBe(T0 + 10_000);
    expect(timer.endsAt).toBe(T0 + 610_000);

    // 4s into prep: still prepping, main timer locked at full duration
    const prepView = computeTimerView(timer, 600, T0 + 4_000);
    expect(prepView.isPrepping).toBe(true);
    expect(prepView.prepSecondsLeft).toBe(6);
    expect(prepView.running).toBe(false);
    expect(prepView.secondsLeft).toBe(600);
    expect(prepView.canComplete).toBe(false);

    // User switches away during prep and returns 5 minutes later (300s after start = 290s into task)
    const returnedMid = computeTimerView(timer, 600, T0 + 300_000);
    expect(returnedMid.isPrepping).toBe(false);
    expect(returnedMid.prepSecondsLeft).toBe(0);
    expect(returnedMid.running).toBe(true);
    expect(returnedMid.secondsLeft).toBe(310);
    expect(returnedMid.isDone).toBe(false);

    // User returns after full prep + task duration elapsed
    const returnedDone = computeTimerView(timer, 600, T0 + 620_000);
    expect(returnedDone.isPrepping).toBe(false);
    expect(returnedDone.running).toBe(true);
    expect(returnedDone.secondsLeft).toBe(0);
    expect(returnedDone.isDone).toBe(true);
    expect(returnedDone.canComplete).toBe(true);
  });

  it('detects task midpoint crossing once without firing on start, pause-resume after half, or completion', () => {
    // 2-minute task (120s): midpoint is 60s
    expect(didCrossMidpoint(null, 60, 120)).toBe(false);
    expect(didCrossMidpoint(62, 61, 120)).toBe(false);
    expect(didCrossMidpoint(61, 60, 120)).toBe(true);
    expect(didCrossMidpoint(60, 59, 120)).toBe(false);

    // Tab backgrounded slightly across midpoint still triggers once when returning
    expect(didCrossMidpoint(63, 57, 120)).toBe(true);
    expect(didCrossMidpoint(57, 56, 120)).toBe(false);

    // Already finished in background (currentSec = 0) does not fire midpoint alongside completion
    expect(didCrossMidpoint(63, 0, 120)).toBe(false);

    // Untimed or 1-second tasks have no midpoint
    expect(didCrossMidpoint(1, 0, 1)).toBe(false);
    expect(didCrossMidpoint(0, 0, 0)).toBe(false);
  });

  it('overrides active or prepping timer duration without starting an idle timer', () => {
    // Idle timer stays null (UI holds local pre-start override so primary CTA stays Start)
    expect(overrideDirectiveTimer(null, 10, 300, T0)).toBeNull();

    // Running override restarts countdown from the new duration
    const running = startDirectiveTimer(10, 600, 600, T0)!;
    const runningCustom = overrideDirectiveTimer(running, 10, 180, T0 + 10_000)!;
    expect(runningCustom).toEqual({
      taskId: 10,
      totalSec: 180,
      remaining: 180,
      endsAt: T0 + 190_000
    });

    // Prep override preserves prepEndsAt and shifts endsAt accordingly
    const prepping = startDirectiveTimerWithPrep(10, 600, T0)!;
    const prepCustom = overrideDirectiveTimer(prepping, 10, 120, T0 + 2_000)!;
    expect(prepCustom.prepEndsAt).toBe(prepping.prepEndsAt);
    expect(prepCustom.totalSec).toBe(120);
    expect(prepCustom.endsAt).toBe(prepping.prepEndsAt! + 120_000);
  });

  it('enforces integer minute bounds (1 to 120) with zero fractional minutes', () => {
    expect(MIN_DURATION_MINUTES).toBe(1);
    expect(MAX_DURATION_MINUTES).toBe(120);
    expect(clampDurationMinutes(0)).toBe(1);
    expect(clampDurationMinutes(-5)).toBe(1);
    expect(clampDurationMinutes(0.5)).toBe(1);
    expect(clampDurationMinutes(12.4)).toBe(12);
    expect(clampDurationMinutes(12.6)).toBe(13);
    expect(clampDurationMinutes(150)).toBe(120);
    expect(clampDurationMinutes(Number.NaN)).toBe(1);
  });
});
