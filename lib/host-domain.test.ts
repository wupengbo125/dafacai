import { describe, expect, it } from 'vitest';
import {
  addLedgerEntry,
  addLedgerEntryOnRecord,
  addTask,
  calcStreakMultiplier,
  calcTaskReward,
  calcTaskRewardWithStreak,
  completeCurrentDirective,
  confirmNextDirective,
  createDefaultState,
  dateKeyCN,
  deleteLedgerEntry,
  deleteLedgerEntryOnRecord,
  deleteTask,
  deriveMistakeLedgerStats,
  deriveTaskLedgerStats,
  editLedgerEntry,
  editMistake,
  editTask,
  enforceEligibility,
  ensureCurrentDirective,
  getTaskCooldownRemainingMs,
  isTaskEligible,
  isTaskScheduledNow,
  nextLedgerId,
  normalizeHostState,
  nowStamp,
  rerollDirective,
  summarize,
  summarizeLedgerSimple,
  todayStr,
  triggerMistake,
  triggerMistakeOnRecord,
  type HostState,
  type TaskItem
} from './host-domain';

// 2026-12-14 10:00:00 UTC+8 (Monday)
const MON_10_00_CN = Date.UTC(2026, 11, 14, 2, 0, 0);
// 2026-12-14 00:30:00 UTC+8 (Monday, still Sunday 16:30 UTC)
const MON_00_30_CN = Date.UTC(2026, 11, 13, 16, 30, 0);

function makeTask(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: 101,
    title: '深度工作',
    desc: '专注推进核心事项',
    minutes: 20,
    ratePerMin: 5,
    coins: 100,
    startTime: '06:00',
    endTime: '23:00',
    weekdays: [1, 2, 3, 4, 5, 6, 0],
    repeatMode: 'once',
    minIntervalMinutes: 1440,
    completedCount: 0,
    ...overrides
  };
}

function makeState(overrides: Partial<HostState> = {}): HostState {
  const base = createDefaultState({ nowMs: MON_10_00_CN, rng: () => 0 });
  return {
    ...base,
    ...overrides
  };
}

describe('UTC+8 clock & monotonic ledger IDs', () => {
  it('formats dateKeyCN, todayStr, and nowStamp in UTC+8 across UTC midnight', () => {
    expect(dateKeyCN(MON_00_30_CN)).toBe('2026-12-14');
    expect(todayStr(MON_00_30_CN)).toBe('2026-12-14');
    expect(nowStamp(MON_00_30_CN)).toBe('2026-12-14 00:30');
  });

  it('generates strictly monotonic ledger IDs even within the same millisecond', () => {
    const id1 = nextLedgerId([], MON_10_00_CN);
    const id2 = nextLedgerId([{ id: id1 }], MON_10_00_CN);
    const id3 = nextLedgerId([{ id: id1 }, { id: id2 }], MON_10_00_CN);
    expect(id1).toBe(MON_10_00_CN);
    expect(id2).toBe(MON_10_00_CN + 1);
    expect(id3).toBe(MON_10_00_CN + 2);
  });
});

describe('reward & streak math', () => {
  it('steps streak multiplier by +5% every 5 streaks and caps at 2.0x', () => {
    expect(calcStreakMultiplier(0)).toBe(1);
    expect(calcStreakMultiplier(4)).toBe(1);
    expect(calcStreakMultiplier(5)).toBe(1.05);
    expect(calcStreakMultiplier(25)).toBe(1.25);
    expect(calcStreakMultiplier(100)).toBe(2);
    expect(calcStreakMultiplier(999)).toBe(2);
  });

  it('computes base and streak-boosted rewards', () => {
    expect(calcTaskReward(5, 20)).toBe(100);
    expect(calcTaskReward(5, 0)).toBe(5);
    expect(calcTaskRewardWithStreak(5, 20, 0)).toBe(100);
    expect(calcTaskRewardWithStreak(5, 20, 10)).toBe(110);
  });
});

describe('scheduling, cross-midnight windows & cooldowns', () => {
  it('handles cross-midnight window by attributing post-midnight hours to previous weekday', () => {
    const nightTask = makeTask({
      startTime: '22:00',
      endTime: '02:00',
      weekdays: [0] // Sunday only
    });
    // Monday 00:30 UTC+8 belongs to Sunday night's cross-midnight window
    expect(isTaskScheduledNow(nightTask, MON_00_30_CN)).toBe(true);
    // Monday 10:00 UTC+8 is outside the window
    expect(isTaskScheduledNow(nightTask, MON_10_00_CN)).toBe(false);
  });

  it('enforces minIntervalMinutes cooldown via lastDoneAt', () => {
    const task = makeTask({
      minIntervalMinutes: 30,
      repeatMode: 'multi',
      lastDoneAt: MON_10_00_CN - 10 * 60_000
    });
    expect(getTaskCooldownRemainingMs(task, MON_10_00_CN)).toBe(20 * 60_000);
    expect(isTaskEligible(task, MON_10_00_CN)).toBe(false);

    const readyAt = MON_10_00_CN + 20 * 60_000;
    expect(getTaskCooldownRemainingMs(task, readyAt)).toBe(0);
    expect(isTaskEligible(task, readyAt)).toBe(true);
  });

  it('preserves active timer in ensureCurrentDirective even if task window expired', () => {
    const expiredTask = makeTask({ id: 201, startTime: '06:00', endTime: '08:00' });
    const state = makeState({
      tasks: [expiredTask, makeTask({ id: 202 })],
      currentTaskId: 201,
      timer: { taskId: 201, totalSec: 1200, remaining: 500, endsAt: MON_10_00_CN + 500_000 }
    });
    const next = ensureCurrentDirective(state, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(next.currentTaskId).toBe(201);
  });
});

describe('directive completion, confirmation & reroll transitions', () => {
  it('completes current directive, awards streak-boosted coins, and clears timer', () => {
    const t1 = makeTask({ id: 101, ratePerMin: 10, minutes: 10, coins: 100 });
    const t2 = makeTask({ id: 102, title: '次日计划' });
    const state = makeState({
      coins: 50,
      streak: 5, // 1.05x -> 105
      completed: 3,
      currentTaskId: 101,
      tasks: [t1, t2],
      timer: { taskId: 101, totalSec: 600, remaining: 0, endsAt: null }
    });

    const res = completeCurrentDirective(state, { nowMs: MON_10_00_CN });
    expect(res).not.toBeNull();
    expect(res!.reward).toBe(105);
    expect(res!.state.coins).toBe(155);
    expect(res!.state.streak).toBe(6);
    expect(res!.state.completed).toBe(4);
    expect(res!.state.currentTaskId).toBe(0);
    expect(res!.state.timer).toBeNull();
    expect(res!.state.ledger).toHaveLength(1);
    expect(res!.state.tasks[0].lastDoneAt).toBe(MON_10_00_CN);

    const confirmed = confirmNextDirective(res!.state, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(confirmed.currentTaskId).toBe(102);
    expect(confirmed.directiveSeq).toBe(state.directiveSeq + 1);
  });

  it('applies escalating reroll costs (0, 20, 40) and blocks 4th reroll', () => {
    const t1 = makeTask({ id: 101, minIntervalMinutes: 0, repeatMode: 'multi' });
    const t2 = makeTask({ id: 102, minIntervalMinutes: 0, repeatMode: 'multi' });
    let s = makeState({ coins: 100, currentTaskId: 101, tasks: [t1, t2] });

    const r1 = rerollDirective(s, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.cost).toBe(0);
    expect(r1.state.coins).toBe(100);
    expect(r1.state.ledger).toHaveLength(0);
    s = r1.state;

    const r2 = rerollDirective(s, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.cost).toBe(20);
    expect(r2.state.coins).toBe(80);
    expect(r2.state.ledger).toHaveLength(1);
    s = r2.state;

    const r3 = rerollDirective(s, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    expect(r3.cost).toBe(40);
    expect(r3.state.coins).toBe(40);
    s = r3.state;

    const r4 = rerollDirective(s, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(r4).toEqual({ ok: false, reason: 'limit_reached' });
  });

  it('clears timer when editing task duration and blocks deleting last task', () => {
    const t1 = makeTask({ id: 101, minutes: 20 });
    const state = makeState({
      tasks: [t1],
      currentTaskId: 101,
      timer: { taskId: 101, totalSec: 1200, remaining: 800, endsAt: null }
    });
    const edited = editTask(state, 101, {
      title: t1.title,
      desc: t1.desc,
      minutes: 15,
      ratePerMin: 5,
      startTime: '06:00',
      endTime: '23:00',
      timeWindows: [{ startTime: '06:00', endTime: '23:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'once',
      minIntervalMinutes: 1440
    });
    expect(edited.timer).toBeNull();
    expect(edited.tasks[0].coins).toBe(75);
    expect(deleteTask(edited, 101)).toEqual({ ok: false, reason: 'min_one_task' });

    const withTwo = addTask(edited, {
      title: '第二条',
      desc: '',
      minutes: 10,
      ratePerMin: 5,
      startTime: '06:00',
      endTime: '23:00',
      timeWindows: [{ startTime: '06:00', endTime: '23:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'multi',
      minIntervalMinutes: 30
    });
    expect(withTwo.tasks).toHaveLength(2);
  });
});

describe('eligibility invariant, mistakes & ledger transitions', () => {
  it('resets streak and downgrades style/sound/spirit automatically on mistake trigger', () => {
    const state = makeState({
      coins: 50_000,
      streak: 12,
      style: 'lab_cow', // requires 20,000
      soundTheme: 'chime', // requires 50,000
      companion: { spirit: 'cloud', hidden: false }, // requires 25,000
      mistakes: [{ id: 1, title: '晚睡', cost: 40_000, todayDate: '', todayCount: 0, totalCount: 0 }]
    });

    const res = triggerMistake(state, { id: 1 }, { nowMs: MON_10_00_CN });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.coins).toBe(10_000);
    expect(res.state.streak).toBe(0);
    expect(res.hadStreak).toBe(true);
    expect(res.state.soundTheme).toBe('jade');
    expect(res.eligibility.soundDowngradedFrom).toBe('chime');
    expect(res.state.style).toBe('celestial'); // highest unlocked <= 10,000
    expect(res.eligibility.styleDowngradedFrom).toBe('lab_cow');
    expect(res.state.companion.spirit).toBe('fox'); // highest unlocked <= 10,000
    expect(res.eligibility.spiritDowngradedFrom).toBe('cloud');
  });

  it('keeps free mycat spirit even when coins go negative', () => {
    const state = makeState({
      coins: 10,
      companion: { spirit: 'mycat', hidden: false }
    });
    const res = addLedgerEntry(state, { title: '扣款', amount: -100 }, { nowMs: MON_10_00_CN });
    expect(res.state.coins).toBe(-90);
    expect(res.state.companion.spirit).toBe('mycat');
    expect(enforceEligibility(res.state).state.companion.spirit).toBe('mycat');
  });

  it('downgrades paid spirit to free mycat below ¥500 and suppresses auto-unlock toast when hidden', () => {
    const paid = makeState({
      coins: 500,
      companion: { spirit: 'tea', hidden: false }
    });
    const dropped = addLedgerEntry(paid, { title: '扣款', amount: -200 }, { nowMs: MON_10_00_CN });
    expect(dropped.state.companion.spirit).toBe('mycat');
    expect(dropped.eligibility.spiritDowngradedFrom).toBe('tea');

    const hidden = makeState({
      coins: 400,
      companion: { spirit: null, hidden: true }
    });
    const earned = addLedgerEntry(hidden, { title: '加钱', amount: 200 }, { nowMs: MON_10_00_CN });
    expect(earned.eligibility.spiritAutoUnlocked).toBeUndefined();
  });

  it('reverses coins and enforces eligibility on ledger edit and delete', () => {
    const s0 = makeState({ coins: 500, style: 'lab_canola' }); // requires 300
    const added = addLedgerEntry(s0, { title: '外快', amount: 100 }, { nowMs: MON_10_00_CN });
    expect(added.state.coins).toBe(600);

    const edited = editLedgerEntry(added.state, added.entry.id, { title: '外快修正', amount: -300 });
    expect(edited).not.toBeNull();
    expect(edited!.state.coins).toBe(200);
    expect(edited!.state.style).toBe('mist'); // downgraded because 200 < 300

    const deleted = deleteLedgerEntry(edited!.state, added.entry.id);
    expect(deleted).not.toBeNull();
    expect(deleted!.state.coins).toBe(500);
  });
});

describe('Worker record helpers & normalization parity', () => {
  it('matches client behavior on add/delete ledger and triggerMistake while preserving extra fields', () => {
    const raw: Record<string, unknown> = {
      coins: 50_000,
      streak: 7,
      style: 'lab_cow',
      soundTheme: 'chime',
      companion: { spirit: 'cloud', hidden: false },
      ledger: [],
      mistakes: [{ id: 1, title: '刷短视频', cost: 40_000, todayDate: '', todayCount: 0, totalCount: 0 }],
      customExtraField: 'keep-me'
    };

    const triggered = triggerMistakeOnRecord(raw, { title: '刷短视频' }, { nowMs: MON_10_00_CN });
    expect('error' in triggered).toBe(false);
    if ('error' in triggered) return;
    expect(triggered.coins).toBe(10_000);
    expect(triggered.state.streak).toBe(0);
    expect(triggered.state.style).toBe('celestial');
    expect(triggered.state.soundTheme).toBe('jade');
    expect((triggered.state.companion as { spirit: string }).spirit).toBe('fox');
    expect(triggered.state.customExtraField).toBe('keep-me');

    const added = addLedgerEntryOnRecord(
      triggered.state,
      { title: '补记', amount: 500 },
      { nowMs: MON_10_00_CN }
    );
    expect(added.entry.id).toBe(MON_10_00_CN + 1);
    expect(added.coins).toBe(10_500);

    const deleted = deleteLedgerEntryOnRecord(added.state, added.entry.id);
    expect(deleted).not.toBeNull();
    expect(deleted!.coins).toBe(10_000);
  });

  it('does not coerce null timer.endsAt or rerollLockedId to 0 during normalization', () => {
    const normalized = normalizeHostState(
      {
        poolVer: 5,
        coins: 100,
        rerollDate: todayStr(MON_10_00_CN),
        rerollCount: 1,
        rerollLockedId: null,
        timer: { taskId: 1, totalSec: 600, remaining: 300, endsAt: null }
      },
      { nowMs: MON_10_00_CN, rng: () => 0 }
    );
    expect(normalized.timer?.endsAt).toBeNull();
    expect(normalized.rerollLockedId).toBeNull();
  });

  it('summarizes ledger consistently in UTC+8 across simple and period summaries', () => {
    const entries = [
      { id: 1, title: '任务A', amount: 100, at: '2026-12-14 09:00' },
      { id: 2, title: '违纪B', amount: -30, at: '2026-12-14 09:30' }
    ];
    expect(summarizeLedgerSimple(entries, 'today', MON_10_00_CN)).toEqual({
      income: 100,
      outcome: 30,
      net: 70,
      count: 2
    });
    const week = summarize(entries, 'week', 0, MON_10_00_CN);
    expect(week.income).toBe(100);
    expect(week.outcome).toBe(30);
    expect(week.net).toBe(70);
  });
});

describe('single-source-of-truth ledger-derived counts for mistakes & tasks', () => {
  it('derives mistake today/total counts and actual todayCost from ledger across trigger, revoke, edit, rename, and manual entry', () => {
    const TUE_10_00_CN = MON_10_00_CN + 24 * 3600_000;
    let s = makeState({
      mistakes: [
        { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 99, totalCount: 999 },
        { id: 2, title: '刷短视频', cost: 100, todayDate: '', todayCount: 5, totalCount: 17 }
      ],
      ledger: []
    });

    // Yesterday trigger at cost 50
    const y1 = triggerMistake(s, { id: 1 }, { nowMs: MON_10_00_CN });
    expect(y1.ok).toBe(true);
    if (!y1.ok) return;
    s = y1.state;

    // Today trigger #1 at cost 50
    const t1 = triggerMistake(s, { id: 1 }, { nowMs: TUE_10_00_CN });
    expect(t1.ok).toBe(true);
    if (!t1.ok) return;
    s = t1.state;

    // Raise cost to 100 and trigger #2 today -> todayCost must be 50 + 100 = 150, not 2 * 100
    s = editMistake(s, 1, { title: '晚睡', cost: 100 });
    const t2 = triggerMistake(s, { id: 1 }, { nowMs: TUE_10_00_CN + 60_000 });
    expect(t2.ok).toBe(true);
    if (!t2.ok) return;
    s = t2.state;

    let derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 60_000);
    expect(derived.byId.get(1)).toEqual({ todayCount: 2, todayCost: 150, totalCount: 3, totalCost: 200 });
    expect(derived.byId.get(2)).toEqual({ todayCount: 0, todayCost: 0, totalCount: 0, totalCost: 0 });
    expect(derived.todayHits).toBe(2);
    expect(derived.todayCost).toBe(150);

    // Revoke today's second entry -> counts & cost drop immediately, matching summarize('all')
    const del = deleteLedgerEntry(s, t2.entry.id)!;
    s = del.state;
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 60_000);
    const allSummary = summarize(s.ledger, 'all', 0, TUE_10_00_CN + 60_000);
    const statsCount = allSummary.entries.filter((e) => e.title.trim() === '晚睡').length;
    expect(derived.byId.get(1)?.totalCount).toBe(statsCount);
    expect(derived.byId.get(1)?.todayCount).toBe(1);
    expect(derived.todayCost).toBe(50);

    // Manual deduction with same title is counted in both views
    const manual = addLedgerEntry(s, { title: '晚睡', amount: -80 }, { nowMs: TUE_10_00_CN + 120_000 });
    s = manual.state;
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 120_000);
    expect(derived.byId.get(1)?.totalCount).toBe(3);
    expect(derived.byId.get(1)?.todayCount).toBe(2);
    expect(derived.todayCost).toBe(130);

    // Editing a ledger entry's title detaches it from the mistake count
    const relabeled = editLedgerEntry(s, manual.entry.id, { title: '大违纪', amount: -3000 })!;
    s = relabeled.state;
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 120_000);
    expect(derived.byId.get(1)?.totalCount).toBe(2);
    expect(derived.byId.get(1)?.todayCount).toBe(1);

    // Renaming the mistake keeps historical ledger entries unified under the new title
    s = editMistake(s, 1, { title: '熬夜', cost: 100 });
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 120_000);
    const renamedSummary = summarize(s.ledger, 'all', 0, TUE_10_00_CN + 120_000);
    expect(derived.byId.get(1)?.totalCount).toBe(2);
    expect(renamedSummary.entries.filter((e) => e.title.trim() === '熬夜')).toHaveLength(2);
    expect(renamedSummary.entries.filter((e) => e.title.trim() === '晚睡')).toHaveLength(0);
  });

  it('derives task today/total counts from ledger and stays in sync on revoke and rename', () => {
    const t1 = makeTask({ id: 101, title: '站桩', repeatMode: 'multi', minIntervalMinutes: 0, completedCount: 50 });
    let s = makeState({ tasks: [t1], currentTaskId: 101, ledger: [] });

    const c1 = completeCurrentDirective(s, { nowMs: MON_10_00_CN })!;
    s = { ...c1.state, currentTaskId: 101 };
    const c2 = completeCurrentDirective(s, { nowMs: MON_10_00_CN + 60_000 })!;
    s = c2.state;

    let derived = deriveTaskLedgerStats(s.tasks, s.ledger, MON_10_00_CN + 60_000);
    expect(derived.get(101)).toEqual({ todayCount: 2, totalCount: 2 });

    // Revoke one ledger entry
    s = deleteLedgerEntry(s, c2.entry.id)!.state;
    derived = deriveTaskLedgerStats(s.tasks, s.ledger, MON_10_00_CN + 60_000);
    expect(derived.get(101)).toEqual({ todayCount: 1, totalCount: 1 });

    // Rename task -> historical ledger stays aligned
    s = editTask(s, 101, {
      title: '站桩 20 分钟',
      desc: t1.desc,
      minutes: t1.minutes,
      ratePerMin: t1.ratePerMin,
      startTime: t1.startTime,
      endTime: t1.endTime,
      timeWindows: [{ startTime: t1.startTime, endTime: t1.endTime }],
      weekdays: t1.weekdays,
      repeatMode: 'multi',
      minIntervalMinutes: 0
    });
    derived = deriveTaskLedgerStats(s.tasks, s.ledger, MON_10_00_CN + 60_000);
    expect(derived.get(101)).toEqual({ todayCount: 1, totalCount: 1 });
    expect(s.ledger.filter((e) => e.title === '站桩 20 分钟')).toHaveLength(1);
  });

  it('returns ledger-derived mistake counts from triggerMistakeOnRecord even when stored counters are stale', () => {
    const raw: Record<string, unknown> = {
      coins: 500,
      streak: 0,
      ledger: [{ id: 1, title: '晚睡', amount: -50, at: '2026-12-13 23:00' }],
      mistakes: [{ id: 1, title: '晚睡', cost: 100, todayDate: '2026-12-14', todayCount: 8, totalCount: 88 }]
    };
    const res = triggerMistakeOnRecord(raw, { id: 1 }, { nowMs: MON_10_00_CN });
    expect('error' in res).toBe(false);
    if ('error' in res) return;
    expect(res.mistake.todayCount).toBe(1);
    expect(res.mistake.totalCount).toBe(2);
  });
});
