import { describe, expect, it } from 'vitest';
import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  PREP_COUNTDOWN_SECONDS,
  clampDurationMinutes,
  completeDirectiveTimer,
  computeTimerView,
  deriveDirectiveActions,
  detectTimerCues,
  didCrossMidpoint,
  formatCountdownSeconds,
  nextDurationOverride,
  overrideDirectiveTimer,
  pauseDirectiveTimer,
  resolveEffectiveTotalSec,
  resolveTaskTimer,
  startDirectiveTimer,
  startDirectiveTimerWithPrep,
  toTimerCueSnapshot,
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

  it('emits full prep -> running -> midpoint -> 3-2-1 -> done cue sequence with zero duplicates', () => {
    const timer = startDirectiveTimerWithPrep(10, 120, T0, 3)!;
    const snapAt = (offsetMs: number) =>
      toTimerCueSnapshot(computeTimerView(timer, 120, T0 + offsetMs), 120);

    let prev = snapAt(0);
    expect(detectTimerCues(null, prev)).toEqual([]);

    const step = (offsetMs: number) => {
      const next = snapAt(offsetMs);
      const cues = detectTimerCues(prev, next);
      prev = next;
      return cues;
    };

    // Prep 3s -> 2s (twice in same second) -> 1s -> running
    expect(step(1_000)).toEqual(['prep_tick']);
    expect(step(1_250)).toEqual([]);
    expect(step(2_000)).toEqual(['prep_tick']);
    expect(step(2_500)).toEqual([]);
    expect(step(3_000)).toEqual(['prep_complete_start']);
    expect(step(3_500)).toEqual([]);

    // Running toward midpoint (60s)
    expect(step(62_000)).toEqual([]); // 61s left
    expect(step(63_000)).toEqual(['midpoint']); // 60s left
    expect(step(63_500)).toEqual([]); // duplicate poll at 60s
    expect(step(64_000)).toEqual([]); // 59s left

    // Final 3-2-1 countdown
    expect(step(119_000)).toEqual([]); // 4s left
    expect(step(120_000)).toEqual(['countdown_tick']); // 3s left
    expect(step(120_500)).toEqual([]); // duplicate poll at 3s
    expect(step(121_000)).toEqual(['countdown_tick']); // 2s left
    expect(step(122_000)).toEqual(['countdown_tick']); // 1s left

    // Completion fires once and stays silent on repeated ticks or after completeDirectiveTimer
    expect(step(123_000)).toEqual(['timer_done']);
    expect(step(123_500)).toEqual([]);
    expect(step(130_000)).toEqual([]);

    const completed = toTimerCueSnapshot(
      computeTimerView(completeDirectiveTimer(timer), 120, T0 + 131_000),
      120
    );
    expect(detectTimerCues(prev, completed)).toEqual([]);
  });

  it('suppresses spurious midpoint/countdown cues across pause-resume and skip-prep, and emits timer_done on expired mount', () => {
    const running = startDirectiveTimer(10, 120, 120, T0)!;
    const beforePause = toTimerCueSnapshot(computeTimerView(running, 120, T0 + 50_000), 120);
    const paused = pauseDirectiveTimer(running, T0 + 50_000);
    const pausedSnap = toTimerCueSnapshot(computeTimerView(paused, 120, T0 + 55_000), 120);
    expect(detectTimerCues(beforePause, pausedSnap)).toEqual([]);

    const resumed = toggleDirectiveTimer(paused, 10, 120, T0 + 60_000)!;
    const resumedSnap = toTimerCueSnapshot(computeTimerView(resumed, 120, T0 + 60_000), 120);
    expect(detectTimerCues(pausedSnap, resumedSnap)).toEqual([]);

    // Skip prep resets previous snapshot to null -> no double prep_complete_start
    const afterSkip = toTimerCueSnapshot(computeTimerView(running, 120, T0), 120);
    expect(detectTimerCues(null, afterSkip)).toEqual([]);

    // Mounting with an already-expired running timer emits timer_done once
    const expiredSnap = toTimerCueSnapshot(computeTimerView(running, 120, T0 + 125_000), 120);
    expect(detectTimerCues(null, expiredSnap)).toEqual(['timer_done']);
    expect(detectTimerCues(expiredSnap, expiredSnap)).toEqual([]);
  });

  it('derives unified primary/secondary action states across all directive phases including cut-in tasks', () => {
    // Non-timed task: ready to complete immediately, shows free reroll
    const untimed = deriveDirectiveActions({
      hasTimer: false,
      totalSec: 0,
      timerView: computeTimerView(null, 0, T0),
      completeLabel: '确认完成',
      rerollCount: 0,
      rerollMax: 3,
      nextRerollCost: 0
    });
    expect(untimed.needsStartFirst).toBe(false);
    expect(untimed.isReadyToComplete).toBe(true);
    expect(untimed.primaryActionKind).toBe('complete');
    expect(untimed.primaryText).toBe('确认完成');
    expect(untimed.primaryIcon).toBe('bolt');
    expect(untimed.secondaryActionKind).toBe('reroll');
    expect(untimed.secondaryLabel).toBe('换一条 · 免费（0/3）');
    expect(untimed.secondaryDisabled).toBe(false);

    // Timed, not started: Start CTA + paid reroll or exhausted reroll
    const idle = deriveDirectiveActions({
      hasTimer: false,
      totalSec: 600,
      timerView: computeTimerView(null, 600, T0),
      completeLabel: '确认完成',
      rerollCount: 1,
      rerollMax: 3,
      nextRerollCost: 5
    });
    expect(idle.needsStartFirst).toBe(true);
    expect(idle.isReadyToComplete).toBe(false);
    expect(idle.primaryActionKind).toBe('start_fresh');
    expect(idle.primaryText).toBe('开始任务');
    expect(idle.primaryIcon).toBe('clock');
    expect(idle.secondaryActionKind).toBe('reroll');
    expect(idle.secondaryLabel).toBe('换一条 · 扣 ¥5（1/3）');

    const exhausted = deriveDirectiveActions({
      hasTimer: false,
      totalSec: 600,
      timerView: computeTimerView(null, 600, T0),
      completeLabel: '确认完成',
      rerollCount: 3,
      rerollMax: 3,
      nextRerollCost: 0
    });
    expect(exhausted.secondaryDisabled).toBe(true);
    expect(exhausted.secondaryLabel).toBe('今日换签已用完（3/3）');

    // Cut-in / queue-jumped tasks override reroll when not prepping/counting down
    const cutInDeferred = deriveDirectiveActions({
      hasTimer: false,
      totalSec: 600,
      timerView: computeTimerView(null, 600, T0),
      completeLabel: '确认完成',
      canCancelQueueJump: true,
      hasDeferredTask: true
    });
    expect(cutInDeferred.secondaryActionKind).toBe('cancel_queue_jump');
    expect(cutInDeferred.secondaryLabel).toBe('插队中 · 退回原任务');

    const cutInNoDeferred = deriveDirectiveActions({
      hasTimer: false,
      totalSec: 0,
      timerView: computeTimerView(null, 0, T0),
      completeLabel: '确认完成',
      canCancelQueueJump: true,
      hasDeferredTask: false
    });
    expect(cutInNoDeferred.secondaryActionKind).toBe('cancel_queue_jump');
    expect(cutInNoDeferred.secondaryLabel).toBe('插队中 · 结束插队');

    // Prepping: skip prep + cancel prep (even for cut-in tasks)
    const preppingTimer = startDirectiveTimerWithPrep(10, 600, T0)!;
    const prepping = deriveDirectiveActions({
      hasTimer: true,
      totalSec: 600,
      timerView: computeTimerView(preppingTimer, 600, T0 + 2_000),
      completeLabel: '确认完成',
      canCancelQueueJump: true,
      hasDeferredTask: true
    });
    expect(prepping.primaryActionKind).toBe('skip_prep');
    expect(prepping.primaryText).toBe('立即开始');
    expect(prepping.secondaryActionKind).toBe('cancel_prep');
    expect(prepping.secondaryLabel).toBe('取消');
    expect(prepping.showAdjustDuration).toBe(false);

    // Running: pause + reset
    const runningTimer = startDirectiveTimer(10, 600, 600, T0)!;
    const running = deriveDirectiveActions({
      hasTimer: true,
      totalSec: 600,
      timerView: computeTimerView(runningTimer, 600, T0 + 10_000),
      completeLabel: '确认完成'
    });
    expect(running.isCountingDown).toBe(true);
    expect(running.isPaused).toBe(false);
    expect(running.primaryActionKind).toBe('toggle');
    expect(running.primaryText).toBe('暂停');
    expect(running.secondaryActionKind).toBe('reset');
    expect(running.showAdjustDuration).toBe(false);
    expect(running.showReset).toBe(true);

    // Paused: resume + adjust duration + reset
    const pausedTimer = pauseDirectiveTimer(runningTimer, T0 + 10_000);
    const paused = deriveDirectiveActions({
      hasTimer: true,
      totalSec: 600,
      timerView: computeTimerView(pausedTimer, 600, T0 + 20_000),
      completeLabel: '确认完成'
    });
    expect(paused.isCountingDown).toBe(true);
    expect(paused.isPaused).toBe(true);
    expect(paused.primaryActionKind).toBe('toggle');
    expect(paused.primaryText).toBe('继续');
    expect(paused.secondaryActionKind).toBe('reset');
    expect(paused.showAdjustDuration).toBe(true);
    expect(paused.showReset).toBe(true);

    // Completed: confirm complete with custom reward label + reset still available on focus face
    const completedTimer = completeDirectiveTimer(runningTimer);
    const completed = deriveDirectiveActions({
      hasTimer: true,
      totalSec: 600,
      timerView: computeTimerView(completedTimer, 600, T0 + 700_000),
      completeLabel: '确认完成 · +¥100',
      rerollCount: 0,
      rerollMax: 3,
      nextRerollCost: 0
    });
    expect(completed.isReadyToComplete).toBe(true);
    expect(completed.isCountingDown).toBe(false);
    expect(completed.isPaused).toBe(false);
    expect(completed.primaryActionKind).toBe('complete');
    expect(completed.primaryText).toBe('确认完成 · +¥100');
    expect(completed.primaryIcon).toBe('bolt');
    expect(completed.secondaryActionKind).toBe('reroll');
    expect(completed.showAdjustDuration).toBe(false);
    expect(completed.showReset).toBe(true);
  });

  it('resolves pre-start custom duration overrides cleanly and clears when matching default or mismatched taskId', () => {
    expect(nextDurationOverride(10, 600, 600)).toBeNull();
    expect(nextDurationOverride(10, 600, 0)).toBeNull();
    expect(nextDurationOverride(10, 600, 300)).toEqual({ taskId: 10, sec: 300 });

    const override = nextDurationOverride(10, 600, 300);
    expect(resolveEffectiveTotalSec(null, 10, 600, override)).toEqual({
      totalSec: 300,
      hasCustomOverride: true
    });

    // Mismatched taskId falls back to default without showing override flag
    expect(resolveEffectiveTotalSec(null, 11, 600, override)).toEqual({
      totalSec: 600,
      hasCustomOverride: false
    });

    // Null taskId falls back safely
    expect(resolveEffectiveTotalSec(null, null, 600, override)).toEqual({
      totalSec: 600,
      hasCustomOverride: false
    });

    // Active timer always wins over any stale pre-start override
    const running = startDirectiveTimer(10, 900, 900, T0)!;
    expect(resolveEffectiveTotalSec(running, 10, 600, override)).toEqual({
      totalSec: 900,
      hasCustomOverride: false
    });
  });
});

