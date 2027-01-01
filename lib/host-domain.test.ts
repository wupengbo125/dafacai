import { describe, expect, it } from 'vitest';
import {
  addLedgerEntry,
  addTask,
  calcStreakMultiplier,
  calcTaskReward,
  calcTaskRewardWithStreak,
  completeCurrentDirective,
  confirmNextDirective,
  createDefaultState,
  dateKeyCN,
  deleteLedgerEntry,
  deleteTask,
  deriveMistakeLedgerStats,
  deriveTaskLedgerStats,
  editLedgerEntry,
  addMistake,
  deleteMistake,
  editMistake,
  editTask,
  hasTaskInputChanged,
  DEFAULT_TASKS,
  CURATED_PUBLIC_TASKS,
  enforceEligibility,
  ensureCurrentDirective,
  getTaskCooldownRemainingMs,
  groupLedgerEntries,
  isTaskEligible,
  hasActiveWindowOutsideLunch,
  isTaskScheduledNow,
  nextLedgerId,
  normalizeHostState,
  normalizeLedgerList,
  SYSTEM_INACTIVE_MISTAKE,
  ensureSystemMistakes,
  isSystemMistake,
  nowStamp,
  cancelQueueJump,
  jumpQueueTask,
  rerollDirective,
  resolveLedgerEntryTitle,
  settleInactiveDays,
  summarize,
  summarizeLedgerSimple,
  todayStr,
  extractPublicTaskDefinition,
  importPublicTask,
  reconcileLinkedTasksOnRecord,
  toggleTaskPublic,
  triggerMistake,
  undoLatestMistake,
  resolveRecordLedger,
  type HostState,
  type LedgerEntry,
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
    expect(edited!.state.style).toBe('qianzhuang'); // downgraded because 200 < 300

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

    const state = normalizeHostState(raw, { nowMs: MON_10_00_CN });
    const triggered = triggerMistake(state, { title: '刷短视频' }, { nowMs: MON_10_00_CN });
    expect(triggered.ok).toBe(true);
    if (!triggered.ok) return;
    expect(triggered.state.coins).toBe(10_000);
    expect(triggered.state.streak).toBe(0);
    expect(triggered.state.style).toBe('celestial');
    expect(triggered.state.soundTheme).toBe('jade');
    expect(triggered.state.companion.spirit).toBe('fox');
    expect((triggered.state as unknown as Record<string, unknown>).customExtraField).toBe('keep-me');

    const added = addLedgerEntry(
      triggered.state,
      { title: '补记', amount: 500 },
      { nowMs: MON_10_00_CN }
    );
    expect(added.entry.id).toBe(MON_10_00_CN + 1);
    expect(added.state.coins).toBe(10_500);

    const deleted = deleteLedgerEntry(added.state, added.entry.id);
    expect(deleted).not.toBeNull();
    expect(deleted!.state.coins).toBe(10_000);
  });

  it('falls back to qianzhuang when stored style is locked at current coins', () => {
    const normalized = normalizeHostState(
      { coins: 0, completed: 0, style: 'lab_canola' },
      { nowMs: MON_10_00_CN, rng: () => 0 }
    );
    expect(normalized.style).toBe('qianzhuang');
    const unlocked = normalizeHostState(
      { coins: 500, style: 'lab_canola' },
      { nowMs: MON_10_00_CN, rng: () => 0 }
    );
    expect(unlocked.style).toBe('lab_canola');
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

describe('day period summary', () => {
  it('summarizes today, yesterday, older/cross-year days, netDelta, and 24 hourly buckets in UTC+8', () => {
    const entries: LedgerEntry[] = [
      { id: 1, title: '早间任务', amount: 100, at: '2026-12-14 08:15' },
      { id: 2, title: '早间加餐', amount: 25.5, at: '2026-12-14 08:45' },
      { id: 3, title: '刷短视频', amount: -30, at: '2026-12-14 23:10' },
      { id: 4, title: '昨日任务', amount: 50, at: '2026-12-13 14:00' },
      { id: 5, title: '更早任务', amount: 80, at: '2026-12-10 09:00' },
      { id: 6, title: '去年任务', amount: 40, at: '2025-12-31 19:30' }
    ];

    const today = summarize(entries, 'day', 0, MON_10_00_CN);
    expect(today.period).toBe('day');
    expect(today.offset).toBe(0);
    expect(today.label).toBe('今日 · 12.14');
    expect(today.prevLabel).toBe('较昨日');
    expect(today.income).toBe(125.5);
    expect(today.incomeCount).toBe(2);
    expect(today.outcome).toBe(30);
    expect(today.net).toBe(95.5);
    expect(today.prevNet).toBe(50);
    expect(today.netDelta).toBe(45.5);
    expect(today.buckets).toHaveLength(24);
    expect(today.buckets[0]).toEqual({
      key: '2026-12-14 00',
      label: '0时',
      income: 0,
      outcome: 0,
      net: 0
    });
    expect(today.buckets[8]).toEqual({
      key: '2026-12-14 08',
      label: '8时',
      income: 125.5,
      outcome: 0,
      net: 125.5
    });
    expect(today.buckets[23]).toEqual({
      key: '2026-12-14 23',
      label: '23时',
      income: 0,
      outcome: 30,
      net: -30
    });

    const yesterday = summarize(entries, 'day', -1, MON_10_00_CN);
    expect(yesterday.label).toBe('昨日 · 12.13');
    expect(yesterday.prevLabel).toBe('较前日');
    expect(yesterday.net).toBe(50);
    expect(yesterday.prevNet).toBe(0);
    expect(yesterday.netDelta).toBe(50);
    expect(yesterday.buckets[14].income).toBe(50);

    const older = summarize(entries, 'day', -4, MON_10_00_CN);
    expect(older.label).toBe('12.10');
    expect(older.prevLabel).toBe('较前日');
    expect(older.net).toBe(80);

    // 2026-01-01 09:00 UTC+8 -> offset -1 is 2025-12-31
    const jan1CN = Date.UTC(2026, 0, 1, 1, 0, 0);
    const prevYearDay = summarize(entries, 'day', -1, jan1CN);
    expect(prevYearDay.label).toBe('昨日 · 2025.12.31');
    expect(prevYearDay.net).toBe(40);
    expect(prevYearDay.buckets[19].income).toBe(40);
  });
});

describe('stable taskId & mistakeId ledger linkage', () => {
  it('keeps task entries unified under latest title after editTask rename', () => {
    const t1 = makeTask({
      id: 101,
      title: '站桩 20 分钟',
      ratePerMin: 5,
      minutes: 20,
      coins: 100,
      repeatMode: 'multi',
      minIntervalMinutes: 0
    });
    const s0 = makeState({ tasks: [t1], currentTaskId: 101, ledger: [] });

    const c1 = completeCurrentDirective(s0, { nowMs: MON_10_00_CN });
    expect(c1).not.toBeNull();
    expect(c1!.entry.taskId).toBe(101);

    const renamed = editTask(c1!.state, 101, {
      title: '站桩 30 分钟',
      desc: t1.desc,
      minutes: 30,
      ratePerMin: 5,
      startTime: '06:00',
      endTime: '23:00',
      timeWindows: [{ startTime: '06:00', endTime: '23:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'multi',
      minIntervalMinutes: 0
    });
    expect(renamed.ledger[0].taskId).toBe(101);
    expect(renamed.ledger[0].title).toBe('站桩 30 分钟');

    const readyAgain: HostState = { ...renamed, currentTaskId: 101 };
    const c2 = completeCurrentDirective(readyAgain, { nowMs: MON_10_00_CN + 60_000 });
    expect(c2).not.toBeNull();
    expect(c2!.entry.taskId).toBe(101);

    const summary = summarize(c2!.state.ledger, 'day', 0, MON_10_00_CN + 60_000);
    const groups = groupLedgerEntries(summary.entries, c2!.state.tasks, c2!.state.mistakes);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual({
      key: 'task:101',
      title: '站桩 30 分钟',
      count: 2,
      total: 250,
      taskId: 101
    });
    for (const entry of summary.entries) {
      expect(resolveLedgerEntryTitle(entry, c2!.state.tasks, c2!.state.mistakes)).toBe(
        '站桩 30 分钟'
      );
    }
  });

  it('backfills legacy unlinked ledger entries in normalizeHostState and editTask', () => {
    const normalized = normalizeHostState(
      {
        poolVer: 5,
        tasks: [makeTask({ id: 101, title: '晨读' }), makeTask({ id: 102, title: '重复名' }), makeTask({ id: 103, title: '重复名' })],
        mistakes: [{ id: 1, title: '晚睡', cost: 50 }],
        ledger: [
          { id: 1, title: '晨读', amount: 100, at: '2026-12-14 08:00' },
          { id: 2, title: '重复名', amount: 50, at: '2026-12-14 09:00' },
          { id: 3, title: '晚睡', amount: -50, at: '2026-12-14 23:30' }
        ]
      },
      { nowMs: MON_10_00_CN, rng: () => 0 }
    );
    expect(normalized.ledger[0].taskId).toBe(101);
    expect(normalized.ledger[1].taskId).toBeUndefined();
    expect(normalized.ledger[2].mistakeId).toBe(1);

    // Also verify editTask backfills a legacy unlinked entry directly
    const legacyState = makeState({
      tasks: [makeTask({ id: 101, title: '旧晨读' })],
      ledger: [{ id: 10, title: '旧晨读', amount: 60, at: '2026-12-14 07:30' }]
    });
    const renamed = editTask(legacyState, 101, {
      title: '新晨读',
      desc: '',
      minutes: 20,
      ratePerMin: 5,
      startTime: '06:00',
      endTime: '23:00',
      timeWindows: [{ startTime: '06:00', endTime: '23:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'once',
      minIntervalMinutes: 1440
    });
    expect(renamed.ledger[0].taskId).toBe(101);
    expect(renamed.ledger[0].title).toBe('新晨读');
  });

  it('links mistakes across editMistake rename and preserves IDs in Worker helpers and normalizeLedgerList', () => {
    const s0 = makeState({
      mistakes: [{ id: 7, title: '刷短视频', cost: 30, todayDate: '', todayCount: 0, totalCount: 0 }],
      ledger: []
    });
    const t1 = triggerMistake(s0, { id: 7 }, { nowMs: MON_10_00_CN });
    expect(t1.ok).toBe(true);
    if (!t1.ok) return;
    expect(t1.entry.mistakeId).toBe(7);

    const renamed = editMistake(t1.state, 7, { title: '无目的刷手机', cost: 40 });
    expect(renamed.ledger[0].mistakeId).toBe(7);
    expect(renamed.ledger[0].title).toBe('无目的刷手机');

    const t2 = triggerMistake(renamed, { id: 7 }, { nowMs: MON_10_00_CN + 60_000 });
    expect(t2.ok).toBe(true);
    if (!t2.ok) return;

    const summary = summarize(t2.state.ledger, 'day', 0, MON_10_00_CN + 60_000);
    const groups = groupLedgerEntries(summary.entries, t2.state.tasks, t2.state.mistakes);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual({
      key: 'mistake:7',
      title: '无目的刷手机',
      count: 2,
      total: -70,
      mistakeId: 7
    });

    const workerState = normalizeHostState(
      {
        coins: 100,
        streak: 1,
        ledger: [{ id: 1, title: '任务', amount: 50, at: '2026-12-14 08:00', taskId: 101 }],
        mistakes: [{ id: 7, title: '无目的刷手机', cost: 40 }]
      },
      { nowMs: MON_10_00_CN }
    );
    const workerRes = triggerMistake(workerState, { id: 7 }, { nowMs: MON_10_00_CN });
    expect(workerRes.ok).toBe(true);
    if (!workerRes.ok) return;
    expect(workerRes.entry.mistakeId).toBe(7);

    const hydrated = normalizeLedgerList(workerRes.state.ledger, MON_10_00_CN);
    expect(hydrated[0].taskId).toBe(101);
    expect(hydrated[1].mistakeId).toBe(7);
  });

  it('re-links an orphaned legacy entry to the task when manually renamed to match the current task title', () => {
    const task = makeTask({ id: 7, title: '深度专注 Carefree' });
    const state = makeState({
      tasks: [task],
      ledger: [
        { id: 1, title: '深度专注核心项目', amount: 450, at: '2026-12-13 09:00' },
        { id: 2, title: '深度专注 Carefree', amount: 450, at: '2026-12-14 09:00', taskId: 7 }
      ]
    });
    const edited = editLedgerEntry(state, 1, { title: '深度专注 Carefree', amount: 450 });
    expect(edited).not.toBeNull();
    expect(edited!.state.ledger[0].taskId).toBe(7);
    const groups = groupLedgerEntries(edited!.state.ledger, edited!.state.tasks, edited!.state.mistakes);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ key: 'task:7', title: '深度专注 Carefree', count: 2, total: 900 });
  });

  it('preserves taskId on amount-only editLedgerEntry and detaches on manual title override', () => {
    const s0 = makeState({
      tasks: [makeTask({ id: 101, title: '深度工作' })],
      ledger: [{ id: 1, title: '深度工作', amount: 100, at: '2026-12-14 09:00', taskId: 101 }]
    });

    const amountOnly = editLedgerEntry(s0, 1, { title: '深度工作', amount: 120 });
    expect(amountOnly).not.toBeNull();
    expect(amountOnly!.state.ledger[0].taskId).toBe(101);
    expect(amountOnly!.state.ledger[0].amount).toBe(120);

    const titleOverride = editLedgerEntry(amountOnly!.state, 1, { title: '特殊奖金', amount: 120 });
    expect(titleOverride).not.toBeNull();
    expect(titleOverride!.state.ledger[0].taskId).toBeUndefined();
    expect(titleOverride!.state.ledger[0].title).toBe('特殊奖金');
  });

  it('keeps deleted task entries grouped by taskId with their preserved newest title', () => {
    const entries: LedgerEntry[] = [
      { id: 2, title: '已删任务(新版)', amount: 150, at: '2026-12-14 11:00', taskId: 999 },
      { id: 1, title: '已删任务(旧版)', amount: 100, at: '2026-12-14 09:00', taskId: 999 }
    ];
    const groups = groupLedgerEntries(entries, [], []);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual({
      key: 'task:999',
      title: '已删任务(新版)',
      count: 2,
      total: 250,
      taskId: 999
    });
  });
});

describe('single-source-of-truth ledger-derived counts for mistakes & tasks', () => {
  it('matches groupLedgerEntries 1-to-1 across trigger, revoke, manual entry, title override, cost change, and rename', () => {
    const TUE_10_00_CN = MON_10_00_CN + 24 * 3600_000;
    let s = makeState({
      mistakes: [
        { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 99, totalCount: 999 },
        { id: 2, title: '刷短视频', cost: 100, todayDate: '', todayCount: 5, totalCount: 17 }
      ],
      ledger: []
    });

    const y1 = triggerMistake(s, { id: 1 }, { nowMs: MON_10_00_CN });
    expect(y1.ok).toBe(true);
    if (!y1.ok) return;
    s = y1.state;

    const t1 = triggerMistake(s, { id: 1 }, { nowMs: TUE_10_00_CN });
    expect(t1.ok).toBe(true);
    if (!t1.ok) return;
    s = t1.state;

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

    // Revoke one entry -> MistakeView and StatsView stay identical
    s = deleteLedgerEntry(s, t2.entry.id)!.state;
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 60_000);
    let groups = groupLedgerEntries(s.ledger, s.tasks, s.mistakes);
    expect(groups.find((g) => g.mistakeId === 1)?.count).toBe(derived.byId.get(1)?.totalCount);
    expect(derived.byId.get(1)?.todayCount).toBe(1);
    expect(derived.todayCost).toBe(50);

    // Manual deduction with same title merges into the exact same group in both views
    const manual = addLedgerEntry(s, { title: '晚睡', amount: -80 }, { nowMs: TUE_10_00_CN + 120_000 });
    s = manual.state;
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 120_000);
    groups = groupLedgerEntries(s.ledger, s.tasks, s.mistakes);
    expect(groups.filter((g) => g.title === '晚睡')).toHaveLength(1);
    expect(groups.find((g) => g.mistakeId === 1)?.count).toBe(3);
    expect(derived.byId.get(1)?.totalCount).toBe(3);
    expect(derived.byId.get(1)?.todayCount).toBe(2);
    expect(derived.todayCost).toBe(130);

    // Title override detaches from mistake in both views
    s = editLedgerEntry(s, manual.entry.id, { title: '大违纪', amount: -3000 })!.state;
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 120_000);
    groups = groupLedgerEntries(s.ledger, s.tasks, s.mistakes);
    expect(groups.find((g) => g.mistakeId === 1)?.count).toBe(2);
    expect(derived.byId.get(1)?.totalCount).toBe(2);

    // Rename mistake -> both views stay unified under new title
    s = editMistake(s, 1, { title: '熬夜', cost: 100 });
    derived = deriveMistakeLedgerStats(s.mistakes, s.ledger, TUE_10_00_CN + 120_000);
    groups = groupLedgerEntries(s.ledger, s.tasks, s.mistakes);
    expect(groups.find((g) => g.mistakeId === 1)).toMatchObject({ title: '熬夜', count: 2 });
    expect(derived.byId.get(1)?.totalCount).toBe(2);
  });

  it('derives task counts via taskId and title fallback in lockstep with groupLedgerEntries', () => {
    const t1 = makeTask({ id: 101, title: '站桩', repeatMode: 'multi', minIntervalMinutes: 0, completedCount: 50 });
    let s = makeState({ tasks: [t1], currentTaskId: 101, ledger: [] });

    const c1 = completeCurrentDirective(s, { nowMs: MON_10_00_CN })!;
    s = { ...c1.state, currentTaskId: 101 };
    const c2 = completeCurrentDirective(s, { nowMs: MON_10_00_CN + 60_000 })!;
    s = c2.state;

    expect(deriveTaskLedgerStats(s.tasks, s.ledger, MON_10_00_CN + 60_000).get(101)).toEqual({
      todayCount: 2,
      totalCount: 2
    });

    s = deleteLedgerEntry(s, c2.entry.id)!.state;
    expect(deriveTaskLedgerStats(s.tasks, s.ledger, MON_10_00_CN + 60_000).get(101)).toEqual({
      todayCount: 1,
      totalCount: 1
    });
  });

  it('returns ledger-derived counts from triggerMistake even when stored counters are stale', () => {
    const raw: Record<string, unknown> = {
      coins: 500,
      streak: 0,
      ledger: [{ id: 1, title: '晚睡', amount: -50, at: '2026-12-13 23:00' }],
      mistakes: [{ id: 1, title: '晚睡', cost: 100, todayDate: '2026-12-14', todayCount: 8, totalCount: 88 }]
    };
    const res = triggerMistake(normalizeHostState(raw, { nowMs: MON_10_00_CN }), { id: 1 }, { nowMs: MON_10_00_CN });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.mistake.todayCount).toBe(1);
    expect(res.mistake.totalCount).toBe(2);
  });

  it('never reuses deleted mistakeId or taskId still referenced in ledger', () => {
    let state = makeState({
      mistakes: [{ id: 3, title: '吃夜宵', cost: 25, todayDate: '2026-12-14', todayCount: 0, totalCount: 0 }],
      tasks: [
        makeTask({ id: 100, title: '站桩' }),
        makeTask({ id: 101, title: '背单词', minutes: 0 })
      ],
      currentTaskId: 101,
      ledger: []
    });
    const mRes = triggerMistake(state, { id: 3 }, { nowMs: MON_10_00_CN });
    expect(mRes.ok).toBe(true);
    if (!mRes.ok) return;
    state = deleteMistake(mRes.state, 3);
    state = addMistake(state, { title: '迟到', cost: 100 }, { nowMs: MON_10_00_CN });
    const newMistake = state.mistakes.find((m) => m.title === '迟到')!;
    expect(newMistake.id).toBeGreaterThan(3);
    expect(deriveMistakeLedgerStats(state.mistakes, state.ledger, MON_10_00_CN).byId.get(newMistake.id)).toEqual({
      todayCount: 0,
      todayCost: 0,
      totalCount: 0,
      totalCost: 0
    });

    const cRes = completeCurrentDirective(state, { nowMs: MON_10_00_CN });
    expect(cRes).not.toBeNull();
    if (!cRes) return;
    const dRes = deleteTask(cRes.state, 101, { nowMs: MON_10_00_CN });
    expect(dRes.ok).toBe(true);
    if (!dRes.ok) return;
    state = addTask(dRes.state, {
      title: '跑步',
      desc: '',
      minutes: 15,
      ratePerMin: 5,
      startTime: '08:00',
      endTime: '22:00',
      timeWindows: [{ startTime: '08:00', endTime: '22:00' }],
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      repeatMode: 'multi',
      minIntervalMinutes: 1200
    });
    const newTask = state.tasks.find((t) => t.title === '跑步')!;
    expect(newTask.id).toBeGreaterThan(101);
    expect(deriveTaskLedgerStats(state.tasks, state.ledger, MON_10_00_CN).get(newTask.id)).toEqual({
      todayCount: 0,
      totalCount: 0
    });
  });

  it('detaches mistakeId and taskId when editLedgerEntry flips amount sign without changing title', () => {
    let state = makeState({
      mistakes: [{ id: 1, title: '晚睡', cost: 50, todayDate: '2026-12-14', todayCount: 0, totalCount: 0 }],
      tasks: [makeTask({ id: 1, title: '正念冥想 10 分钟', minutes: 0 })],
      currentTaskId: 1,
      ledger: []
    });
    const mRes = triggerMistake(state, { id: 1 }, { nowMs: MON_10_00_CN });
    expect(mRes.ok).toBe(true);
    if (!mRes.ok) return;
    const mistakeEntryId = mRes.entry.id;
    const editedMistake = editLedgerEntry(mRes.state, mistakeEntryId, { title: '晚睡', amount: 50 });
    expect(editedMistake).not.toBeNull();
    const flippedMistakeEntry = editedMistake!.state.ledger.find((e) => e.id === mistakeEntryId)!;
    expect(flippedMistakeEntry.mistakeId).toBeUndefined();
    expect(deriveMistakeLedgerStats(editedMistake!.state.mistakes, editedMistake!.state.ledger, MON_10_00_CN).byId.get(1)).toEqual({
      todayCount: 0,
      todayCost: 0,
      totalCount: 0,
      totalCost: 0
    });

    const cRes = completeCurrentDirective(editedMistake!.state, { nowMs: MON_10_00_CN + 60_000 });
    expect(cRes).not.toBeNull();
    if (!cRes) return;
    const taskEntryId = cRes.entry.id;
    const editedTask = editLedgerEntry(cRes.state, taskEntryId, { title: '正念冥想 10 分钟', amount: -100 });
    expect(editedTask).not.toBeNull();
    const flippedTaskEntry = editedTask!.state.ledger.find((e) => e.id === taskEntryId)!;
    expect(flippedTaskEntry.taskId).toBeUndefined();
    expect(deriveTaskLedgerStats(editedTask!.state.tasks, editedTask!.state.ledger, MON_10_00_CN).get(1)).toEqual({
      todayCount: 0,
      totalCount: 0
    });
  });

  it('backfills legacy demerits in resolveRecordLedger and triggerMistake after normalizeHostState', () => {
    const raw: Record<string, unknown> = {
      coins: 500,
      streak: 0,
      ledger: [],
      demerits: [{ id: 11, title: '晚睡', cost: 50, at: '2026-12-14 09:00' }],
      mistakes: [{ id: 1, title: '晚睡', cost: 50, todayDate: '2026-12-14', todayCount: 1, totalCount: 1 }]
    };
    const resolved = resolveRecordLedger(raw, MON_10_00_CN);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].amount).toBe(-50);

    const res = triggerMistake(normalizeHostState(raw, { nowMs: MON_10_00_CN }), { id: 1 }, { nowMs: MON_10_00_CN });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.mistake.todayCount).toBe(2);
    expect(res.mistake.totalCount).toBe(2);
    expect(res.state.ledger.length).toBe(2);
  });
});

describe('skipLunchBreak scheduling, persistence & directive deferral', () => {
  // 2026-12-14 UTC+8 boundary timestamps around 13:00-14:00
  const MON_12_59_CN = Date.UTC(2026, 11, 14, 4, 59, 0);
  const MON_13_00_CN = Date.UTC(2026, 11, 14, 5, 0, 0);
  const MON_13_05_CN = Date.UTC(2026, 11, 14, 5, 5, 0);
  const MON_13_30_CN = Date.UTC(2026, 11, 14, 5, 30, 0);
  const MON_13_59_CN = Date.UTC(2026, 11, 14, 5, 59, 0);
  const MON_14_00_CN = Date.UTC(2026, 11, 14, 6, 0, 0);

  it('blocks skipLunchBreak tasks during [13:00, 14:00) UTC+8 for both 08:00-22:00 and all-day windows', () => {
    const dayTask = makeTask({
      id: 301,
      startTime: '08:00',
      endTime: '22:00',
      skipLunchBreak: true
    });
    const allDayTask = makeTask({
      id: 302,
      startTime: '00:00',
      endTime: '00:00',
      skipLunchBreak: true
    });

    for (const task of [dayTask, allDayTask]) {
      expect(isTaskScheduledNow(task, MON_12_59_CN)).toBe(true);
      expect(isTaskEligible(task, MON_12_59_CN)).toBe(true);

      expect(isTaskScheduledNow(task, MON_13_00_CN)).toBe(false);
      expect(isTaskEligible(task, MON_13_00_CN)).toBe(false);

      expect(isTaskScheduledNow(task, MON_13_30_CN)).toBe(false);
      expect(isTaskEligible(task, MON_13_30_CN)).toBe(false);

      expect(isTaskScheduledNow(task, MON_13_59_CN)).toBe(false);
      expect(isTaskEligible(task, MON_13_59_CN)).toBe(false);

      expect(isTaskScheduledNow(task, MON_14_00_CN)).toBe(true);
      expect(isTaskEligible(task, MON_14_00_CN)).toBe(true);
    }
  });

  it('keeps tasks eligible at 13:30 UTC+8 when skipLunchBreak is false or omitted', () => {
    const omittedTask = makeTask({ id: 303, startTime: '08:00', endTime: '22:00' });
    const falseTask = makeTask({
      id: 304,
      startTime: '00:00',
      endTime: '00:00',
      skipLunchBreak: false
    });

    expect(isTaskScheduledNow(omittedTask, MON_13_30_CN)).toBe(true);
    expect(isTaskEligible(omittedTask, MON_13_30_CN)).toBe(true);
    expect(isTaskScheduledNow(falseTask, MON_13_30_CN)).toBe(true);
    expect(isTaskEligible(falseTask, MON_13_30_CN)).toBe(true);
  });

  it('persists skipLunchBreak across addTask, editTask toggling, and normalizeHostState', () => {
    const base = makeState({ tasks: [makeTask({ id: 101, skipLunchBreak: false })] });
    const added = addTask(base, {
      title: '午休避让任务',
      desc: '避开午睡时段',
      minutes: 15,
      ratePerMin: 5,
      startTime: '08:00',
      endTime: '22:00',
      timeWindows: [{ startTime: '08:00', endTime: '22:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'multi',
      minIntervalMinutes: 60,
      skipLunchBreak: true
    });
    const created = added.tasks.find((t) => t.title === '午休避让任务')!;
    expect(created.skipLunchBreak).toBe(true);

    const normalizedOn = normalizeHostState(added, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(normalizedOn.tasks.find((t) => t.id === created.id)?.skipLunchBreak).toBe(true);
    expect(normalizedOn.tasks.find((t) => t.id === 101)?.skipLunchBreak).toBe(false);

    const toggledOff = editTask(normalizedOn, created.id, {
      title: created.title,
      desc: created.desc,
      minutes: created.minutes,
      ratePerMin: created.ratePerMin,
      startTime: created.startTime,
      endTime: created.endTime,
      timeWindows: created.timeWindows ?? [{ startTime: created.startTime, endTime: created.endTime }],
      weekdays: created.weekdays,
      repeatMode: created.repeatMode,
      minIntervalMinutes: created.minIntervalMinutes ?? 60,
      skipLunchBreak: false
    });
    expect(toggledOff.tasks.find((t) => t.id === created.id)?.skipLunchBreak).toBe(false);

    const normalizedOff = normalizeHostState(toggledOff, { nowMs: MON_10_00_CN, rng: () => 0 });
    expect(normalizedOff.tasks.find((t) => t.id === created.id)?.skipLunchBreak).toBe(false);

    const toggledBackOn = editTask(normalizedOff, created.id, {
      title: created.title,
      desc: created.desc,
      minutes: created.minutes,
      ratePerMin: created.ratePerMin,
      startTime: created.startTime,
      endTime: created.endTime,
      timeWindows: created.timeWindows ?? [{ startTime: created.startTime, endTime: created.endTime }],
      weekdays: created.weekdays,
      repeatMode: created.repeatMode,
      minIntervalMinutes: created.minIntervalMinutes ?? 60,
      skipLunchBreak: true
    });
    expect(toggledBackOn.tasks.find((t) => t.id === created.id)?.skipLunchBreak).toBe(true);
  });

  it('defers skipLunchBreak current directive at 13:05, switches to eligible fallback or 0, and restores at 14:00', () => {
    const lunchSkipped = makeTask({
      id: 401,
      title: '避开午休任务',
      startTime: '08:00',
      endTime: '22:00',
      skipLunchBreak: true
    });
    const lunchAllowed = makeTask({
      id: 402,
      title: '午休可做任务',
      startTime: '08:00',
      endTime: '22:00',
      skipLunchBreak: false
    });

    // With an eligible alternative, switches to it and defers 401
    const withAlternative = makeState({
      tasks: [lunchSkipped, lunchAllowed],
      currentTaskId: 401,
      deferredTaskIds: [],
      timer: null
    });
    const atLunchWithAlt = ensureCurrentDirective(withAlternative, {
      nowMs: MON_13_05_CN,
      rng: () => 0
    });
    expect(atLunchWithAlt.currentTaskId).toBe(402);
    expect(atLunchWithAlt.deferredTaskIds).toContain(401);

    // Without any eligible alternative, defers 401 and sets currentTaskId to 0, then restores 401 at 14:00
    const onlySkipped = makeState({
      tasks: [lunchSkipped],
      currentTaskId: 401,
      deferredTaskIds: [],
      timer: null
    });
    const atLunchSolo = ensureCurrentDirective(onlySkipped, {
      nowMs: MON_13_05_CN,
      rng: () => 0
    });
    expect(atLunchSolo.currentTaskId).toBe(0);
    expect(atLunchSolo.deferredTaskIds).toContain(401);

    const afterLunch = ensureCurrentDirective(atLunchSolo, {
      nowMs: MON_14_00_CN,
      rng: () => 0
    });
    expect(afterLunch.currentTaskId).toBe(401);
    expect(afterLunch.deferredTaskIds).not.toContain(401);
  });

  it('preserves skipLunchBreak in editTask when optional field is omitted', () => {
    const base = makeState();
    const added = addTask(base, {
      title: '午休避开保留测试',
      desc: '',
      minutes: 10,
      ratePerMin: 5,
      startTime: '08:00',
      endTime: '22:00',
      timeWindows: [{ startTime: '08:00', endTime: '22:00' }],
      weekdays: [1, 2, 3, 4, 5],
      repeatMode: 'multi',
      minIntervalMinutes: 1200,
      skipLunchBreak: true
    });
    const created = added.tasks[0];
    const edited = editTask(added, created.id, {
      title: '午休避开保留测试-改名',
      desc: '',
      minutes: 10,
      ratePerMin: 5,
      startTime: '08:00',
      endTime: '22:00',
      timeWindows: [{ startTime: '08:00', endTime: '22:00' }],
      weekdays: [1, 2, 3, 4, 5],
      repeatMode: 'multi',
      minIntervalMinutes: 1200
    });
    expect(edited.tasks.find((t) => t.id === created.id)?.skipLunchBreak).toBe(true);
  });

  it('detects when all time windows fall wholly inside lunch break', () => {
    expect(hasActiveWindowOutsideLunch([{ startTime: '13:00', endTime: '14:00' }], true)).toBe(false);
    expect(hasActiveWindowOutsideLunch([{ startTime: '13:15', endTime: '13:45' }], true)).toBe(false);
    expect(hasActiveWindowOutsideLunch([{ startTime: '13:00', endTime: '14:00' }], false)).toBe(true);
    expect(hasActiveWindowOutsideLunch([{ startTime: '08:00', endTime: '22:00' }], true)).toBe(true);
    expect(hasActiveWindowOutsideLunch([{ startTime: '00:00', endTime: '00:00' }], true)).toBe(true);
    expect(hasActiveWindowOutsideLunch([{ startTime: '22:00', endTime: '14:00' }], true)).toBe(true);
  });
});


describe('system inactive-day mistake & automatic settlement', () => {
  // 2026-01-05 10:00:00 UTC+8 (tests single-digit month and day zero-padding)
  const JAN_05_10_00_CN = Date.UTC(2026, 0, 5, 2, 0, 0);
  // 2026-12-17 10:00:00 UTC+8
  const THU_10_00_CN = Date.UTC(2026, 11, 17, 2, 0, 0);

  it('always includes canonical system mistake in createDefaultState and normalizeHostState', () => {
    const def = createDefaultState({ nowMs: JAN_05_10_00_CN, rng: () => 0 });
    expect(def.lastActivityCheckDate).toBe('2026-01-05');
    const sysDef = def.mistakes.find((m) => m.id === SYSTEM_INACTIVE_MISTAKE.id);
    expect(sysDef).toMatchObject({
      id: 9001,
      title: '当天未做任务',
      cost: 100,
      system: true
    });
    expect(def.mistakes[def.mistakes.length - 1].id).toBe(9001);

    // Existing user with mistakesTouched: true and empty mistakes still gets system mistake
    const emptyUser = normalizeHostState(
      {
        poolVer: 5,
        mistakesTouched: true,
        mistakes: []
      },
      { nowMs: MON_10_00_CN, rng: () => 0 }
    );
    expect(emptyUser.mistakes).toHaveLength(1);
    expect(emptyUser.mistakes[0]).toMatchObject({
      id: 9001,
      title: '当天未做任务',
      cost: 100,
      system: true
    });
    // Legacy state without lastActivityCheckDate leaves it undefined for safe first-run init
    expect(emptyUser.lastActivityCheckDate).toBeUndefined();

    // Tampered or duplicated raw JSON is restored to a single canonical item
    const tampered = normalizeHostState(
      {
        poolVer: 5,
        mistakesTouched: true,
        mistakes: [
          { id: 9001, title: '被篡改', cost: 1, system: false, totalCount: 2 },
          { id: 1, title: '晚睡', cost: 50 },
          { id: 9001, title: '重复项', cost: 999 }
        ]
      },
      { nowMs: MON_10_00_CN, rng: () => 0 }
    );
    expect(tampered.mistakes.filter((m) => m.id === 9001)).toHaveLength(1);
    expect(tampered.mistakes[tampered.mistakes.length - 1]).toMatchObject({
      id: 9001,
      title: '当天未做任务',
      cost: 100,
      system: true,
      totalCount: 2
    });
  });

  it('refuses to edit, delete, or manually trigger the system mistake and keeps user IDs separate', () => {
    const base = makeState({
      coins: 500,
      streak: 4,
      mistakes: ensureSystemMistakes([
        { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 }
      ])
    });

    expect(isSystemMistake({ id: 9001 })).toBe(true);
    expect(isSystemMistake({ id: 1, system: true })).toBe(true);
    expect(isSystemMistake({ id: 1 })).toBe(false);

    // editMistake & deleteMistake are no-ops on system mistake
    expect(editMistake(base, 9001, { title: '改名', cost: 1 })).toBe(base);
    expect(deleteMistake(base, 9001)).toBe(base);

    // triggerMistake refuses by id and by title
    expect(triggerMistake(base, { id: 9001 }, { nowMs: MON_10_00_CN })).toEqual({
      ok: false,
      reason: 'system_readonly'
    });
    expect(triggerMistake(base, { title: '当天未做任务' }, { nowMs: MON_10_00_CN })).toEqual({
      ok: false,
      reason: 'system_readonly'
    });

    // addMistake skips system mistake id 9001
    const added = addMistake(base, { title: '拖延', cost: 20 }, { nowMs: MON_10_00_CN });
    expect(added.mistakes[0].id).toBe(2);

    // If a user mistake already had id 9000, next id jumps over 9001 to 9002
    const nearSystem = makeState({
      mistakes: ensureSystemMistakes([
        { id: 9000, title: '大号违纪', cost: 10, todayDate: '', todayCount: 0, totalCount: 0 }
      ])
    });
    const jumped = addMistake(nearSystem, { title: '跳过系统ID', cost: 15 }, { nowMs: MON_10_00_CN });
    expect(jumped.mistakes[0].id).toBe(9002);
  });

  it('does not penalize a day that had positive income even if net is zero or negative', () => {
    const state = makeState({
      coins: 100,
      streak: 3,
      lastActivityCheckDate: '2026-12-13',
      ledger: [
        { id: 1, title: '早起喝温水', amount: 10, at: '2026-12-13 08:00' },
        { id: 2, title: '扣款', amount: -10, at: '2026-12-13 20:00' }
      ]
    });

    const res = settleInactiveDays(state, { nowMs: MON_10_00_CN });
    expect(res.penalizedDays).toEqual([]);
    expect(res.totalPenalty).toBe(0);
    expect(res.state.coins).toBe(100);
    expect(res.state.streak).toBe(3);
    expect(res.state.ledger).toHaveLength(2);
    expect(res.state.lastActivityCheckDate).toBe('2026-12-14');
  });

  it('penalizes a past day with only deductions (zero positive income) and resets streak', () => {
    const state = makeState({
      coins: 350,
      streak: 5,
      style: 'lab_canola', // requires 300 -> drops to 250 so downgrades to qianzhuang
      lastActivityCheckDate: '2026-12-13',
      ledger: [{ id: 1, title: '刷短视频', amount: -30, at: '2026-12-13 21:00', mistakeId: 2 }]
    });

    const res = settleInactiveDays(state, { nowMs: MON_10_00_CN });
    expect(res.penalizedDays).toEqual(['2026-12-13']);
    expect(res.totalPenalty).toBe(100);
    expect(res.state.coins).toBe(250);
    expect(res.state.streak).toBe(0);
    expect(res.state.style).toBe('qianzhuang');
    expect(res.eligibility.styleDowngradedFrom).toBe('lab_canola');
    expect(res.state.lastActivityCheckDate).toBe('2026-12-14');

    const penaltyEntry = res.state.ledger.find((e) => e.mistakeId === 9001);
    expect(penaltyEntry).toMatchObject({
      title: '当天未做任务',
      amount: -100,
      at: '2026-12-13 23:59:59',
      mistakeId: 9001
    });
    const sysMistake = res.state.mistakes.find((m) => m.id === 9001)!;
    expect(sysMistake.totalCount).toBe(1);
    expect(sysMistake.todayCount).toBe(0);
  });

  it('settles multi-day absence across all missed days and skips active days', () => {
    // Checked on 12-13, now 12-17: 12-13 missed, 12-14 active, 12-15 missed, 12-16 missed, 12-17 today (not settled)
    const state = makeState({
      coins: 500,
      streak: 2,
      lastActivityCheckDate: '2026-12-13',
      ledger: [{ id: 1, title: '正念冥想', amount: 100, at: '2026-12-14 21:15', taskId: 1 }]
    });

    const res = settleInactiveDays(state, { nowMs: THU_10_00_CN });
    expect(res.penalizedDays).toEqual(['2026-12-13', '2026-12-15', '2026-12-16']);
    expect(res.totalPenalty).toBe(300);
    expect(res.state.coins).toBe(200);
    expect(res.state.streak).toBe(0);
    expect(res.state.lastActivityCheckDate).toBe('2026-12-17');

    const penalties = res.state.ledger.filter((e) => e.mistakeId === 9001);
    expect(penalties).toHaveLength(3);
    expect(penalties.map((e) => e.at)).toEqual([
      '2026-12-13 23:59:59',
      '2026-12-15 23:59:59',
      '2026-12-16 23:59:59'
    ]);
    expect(res.state.mistakes.find((m) => m.id === 9001)?.totalCount).toBe(3);
  });

  it('is idempotent on repeated calls and when lastActivityCheckDate is rewound', () => {
    const state = makeState({
      coins: 300,
      lastActivityCheckDate: '2026-12-13',
      ledger: []
    });

    const first = settleInactiveDays(state, { nowMs: MON_10_00_CN });
    expect(first.penalizedDays).toEqual(['2026-12-13']);
    expect(first.state.coins).toBe(200);

    // Calling again on the same day returns the exact same state reference
    const second = settleInactiveDays(first.state, { nowMs: MON_10_00_CN });
    expect(second.state).toBe(first.state);
    expect(second.penalizedDays).toEqual([]);
    expect(second.totalPenalty).toBe(0);

    // Rewinding lastActivityCheckDate does not double-charge an already penalized day
    const rewound: HostState = { ...first.state, lastActivityCheckDate: '2026-12-13' };
    const third = settleInactiveDays(rewound, { nowMs: MON_10_00_CN });
    expect(third.penalizedDays).toEqual([]);
    expect(third.totalPenalty).toBe(0);
    expect(third.state.coins).toBe(200);
    expect(third.state.ledger.filter((e) => e.mistakeId === 9001)).toHaveLength(1);
  });

  it('initializes first-time upgrade without retroactive penalties and never penalizes today', () => {
    const legacy = makeState({
      coins: 200,
      streak: 4,
      lastActivityCheckDate: undefined,
      ledger: []
    });

    const upgraded = settleInactiveDays(legacy, { nowMs: MON_10_00_CN });
    expect(upgraded.penalizedDays).toEqual([]);
    expect(upgraded.totalPenalty).toBe(0);
    expect(upgraded.state.coins).toBe(200);
    expect(upgraded.state.streak).toBe(4);
    expect(upgraded.state.lastActivityCheckDate).toBe('2026-12-14');

    // In-progress today with zero income is never penalized
    const sameDay = settleInactiveDays(upgraded.state, { nowMs: MON_10_00_CN + 6 * 3600_000 });
    expect(sameDay.state).toBe(upgraded.state);
    expect(sameDay.penalizedDays).toEqual([]);
  });
});

describe('undoLatestMistake', () => {
  it('undoes the most recent matching mistake entry, refunds coins, updates counts, and preserves unrelated entries', () => {
    const raw: Record<string, unknown> = {
      coins: 500,
      streak: 0,
      mistakes: [
        { id: 1, title: '晚睡', cost: 50, todayDate: '2026-12-14', todayCount: 2, totalCount: 2 },
        { id: 2, title: '刷短视频', cost: 30, todayDate: '2026-12-14', todayCount: 1, totalCount: 1 }
      ],
      ledger: [
        { id: 100, title: '晚睡', amount: -50, at: '2026-12-14 08:00', mistakeId: 1 },
        { id: 101, title: '早间任务', amount: 100, at: '2026-12-14 09:00', taskId: 10 },
        { id: 102, title: '刷短视频', amount: -30, at: '2026-12-14 09:30', mistakeId: 2 },
        { id: 103, title: '晚睡', amount: -50, at: '2026-12-14 10:00', mistakeId: 1 }
      ]
    };

    const res = undoLatestMistake(normalizeHostState(raw, { nowMs: MON_10_00_CN }), { id: 1 }, { nowMs: MON_10_00_CN });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.undone.id).toBe(103);
    expect(res.state.coins).toBe(550);
    expect(res.mistake.todayDate).toBe(todayStr(MON_10_00_CN));
    expect(res.mistake.todayCount).toBe(1);
    expect(res.mistake.totalCount).toBe(1);
    expect(res.state.ledger.map((e) => e.id)).toEqual([100, 101, 102]);
    expect(res.state.mistakes.find((m) => m.id === 1)).toMatchObject({ todayCount: 1, totalCount: 1 });
    expect(res.state.mistakes.find((m) => m.id === 2)).toMatchObject({ todayCount: 1, totalCount: 1 });
  });

  it('undoes twice in reverse order and returns no_record on the third call', () => {
    const raw: Record<string, unknown> = {
      coins: 200,
      mistakes: [{ id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 }],
      ledger: [
        { id: 1, title: '晚睡', amount: -50, at: '2026-12-13 23:30' }, // legacy unlinked entry
        { id: 2, title: '晚睡', amount: -50, at: '2026-12-14 09:00', mistakeId: 1 }
      ]
    };

    const u1 = undoLatestMistake(normalizeHostState(raw, { nowMs: MON_10_00_CN }), { id: 1 }, { nowMs: MON_10_00_CN });
    expect(u1.ok).toBe(true);
    if (!u1.ok) return;
    expect(u1.undone.id).toBe(2);
    expect(u1.state.coins).toBe(250);
    expect(u1.mistake.todayCount).toBe(0);
    expect(u1.mistake.totalCount).toBe(1);

    const u2 = undoLatestMistake(u1.state, { id: 1 }, { nowMs: MON_10_00_CN });
    expect(u2.ok).toBe(true);
    if (!u2.ok) return;
    expect(u2.undone.id).toBe(1);
    expect(u2.state.coins).toBe(300);
    expect(u2.mistake.todayCount).toBe(0);
    expect(u2.mistake.totalCount).toBe(0);

    const u3 = undoLatestMistake(u2.state, { id: 1 }, { nowMs: MON_10_00_CN });
    expect(u3).toEqual({ ok: false, reason: 'no_record' });
  });

  it('rejects SYSTEM_INACTIVE_MISTAKE with system_readonly', () => {
    const state = normalizeHostState(
      {
        coins: 100,
        mistakes: ensureSystemMistakes([
          { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 }
        ]),
        ledger: [
          {
            id: 99,
            title: SYSTEM_INACTIVE_MISTAKE.title,
            amount: -SYSTEM_INACTIVE_MISTAKE.cost,
            at: '2026-12-13 23:59:59',
            mistakeId: SYSTEM_INACTIVE_MISTAKE.id
          }
        ]
      },
      { nowMs: MON_10_00_CN }
    );

    expect(
      undoLatestMistake(state, { id: SYSTEM_INACTIVE_MISTAKE.id }, { nowMs: MON_10_00_CN })
    ).toEqual({ ok: false, reason: 'system_readonly' });
    expect(
      undoLatestMistake(state, { title: SYSTEM_INACTIVE_MISTAKE.title }, { nowMs: MON_10_00_CN })
    ).toEqual({ ok: false, reason: 'system_readonly' });
  });

  it('supports lookup by title and returns not_found with available user mistakes for unknown selectors', () => {
    const state = normalizeHostState(
      {
        coins: 300,
        mistakes: ensureSystemMistakes([
          { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 },
          { id: 2, title: '刷短视频', cost: 30, todayDate: '', todayCount: 0, totalCount: 0 }
        ]),
        ledger: [{ id: 10, title: '刷短视频', amount: -30, at: '2026-12-14 09:00', mistakeId: 2 }]
      },
      { nowMs: MON_10_00_CN }
    );

    const byTitle = undoLatestMistake(state, { title: '  刷短视频 ' }, { nowMs: MON_10_00_CN });
    expect(byTitle.ok).toBe(true);
    if (!byTitle.ok) return;
    expect(byTitle.undone.id).toBe(10);
    expect(byTitle.state.coins).toBe(330);

    const missing = undoLatestMistake(state, { title: '不存在的违纪' }, { nowMs: MON_10_00_CN });
    expect(missing).toEqual({
      ok: false,
      reason: 'not_found',
      available: [
        { id: 1, title: '晚睡', cost: 50 },
        { id: 2, title: '刷短视频', cost: 30 }
      ]
    });
  });
});

describe('task pool queue-jump (插队)', () => {
  it('suspends the current task, allows jumping to a cooling-down task, pins it across ensureCurrentDirective, and restores original on completion', () => {
    const t0 = Date.UTC(2026, 4, 1, 2, 0, 0); // 10:00 UTC+8
    const base = createDefaultState({ nowMs: t0, rng: () => 0 });
    const origId = base.currentTaskId;
    const target = base.tasks.find((t) => t.id !== origId)!;

    // Put target task into active cooldown (done 1 minute ago with 20h interval)
    const withCooldown: HostState = {
      ...base,
      tasks: base.tasks.map((t) =>
        t.id === target.id ? { ...t, lastDoneAt: t0 - 60_000, minIntervalMinutes: 1200 } : t
      )
    };

    const jumped = jumpQueueTask(withCooldown, target.id, { nowMs: t0 });
    expect(jumped.currentTaskId).toBe(target.id);
    expect(jumped.manualTaskId).toBe(target.id);
    expect(jumped.deferredTaskIds[0]).toBe(origId);

    // ensureCurrentDirective must NOT evict a manually jumped cooling-down task
    const ensured = ensureCurrentDirective(jumped, { nowMs: t0 + 1000 });
    expect(ensured.currentTaskId).toBe(target.id);
    expect(ensured.manualTaskId).toBe(target.id);

    // Completing the jumped task clears manualTaskId and restores the original task next
    const completed = completeCurrentDirective(ensured, { nowMs: t0 + 60_000 })!;
    expect(completed.state.manualTaskId).toBeNull();
    const next = confirmNextDirective(completed.state, { nowMs: t0 + 60_000 });
    expect(next.currentTaskId).toBe(origId);
    expect(next.deferredTaskIds).not.toContain(origId);
  });

  it('keeps the original system task on chained jumps and restores it via cancelQueueJump without spending rerolls', () => {
    const t0 = Date.UTC(2026, 4, 1, 2, 0, 0);
    const base = createDefaultState({ nowMs: t0, rng: () => 0 });
    const origId = base.currentTaskId;
    const [b, c] = base.tasks.filter((t) => t.id !== origId);

    const jumpedB = jumpQueueTask(base, b.id, { nowMs: t0 });
    const jumpedC = jumpQueueTask(jumpedB, c.id, { nowMs: t0 });
    expect(jumpedC.currentTaskId).toBe(c.id);
    expect(jumpedC.manualTaskId).toBe(c.id);
    // Original task stays deferred; intermediate jump B is not stacked
    expect(jumpedC.deferredTaskIds).toEqual([origId]);

    const restored = cancelQueueJump(jumpedC, { nowMs: t0 });
    expect(restored.currentTaskId).toBe(origId);
    expect(restored.manualTaskId).toBeNull();
    expect(restored.deferredTaskIds).toEqual([]);
    expect(restored.rerollCount).toBe(base.rerollCount);
    expect(restored.coins).toBe(base.coins);
  });

  it('cancelQueueJump skips deferred tasks that became outside their time window instead of restoring an ineligible task', () => {
    const tMorning = Date.UTC(2026, 4, 1, 2, 0, 0); // 10:00 UTC+8
    const tEvening = Date.UTC(2026, 4, 1, 10, 0, 0); // 18:00 UTC+8
    const base = createDefaultState({ nowMs: tMorning, rng: () => 0 });
    const origId = base.currentTaskId;
    const target = base.tasks.find((t) => t.id !== origId)!;

    // Restrict original task to 09:00-11:00 only
    const constrained: HostState = {
      ...base,
      tasks: base.tasks.map((t) =>
        t.id === origId
          ? { ...t, startTime: '09:00', endTime: '11:00', timeWindows: [{ startTime: '09:00', endTime: '11:00' }] }
          : t
      )
    };

    const jumped = jumpQueueTask(constrained, target.id, { nowMs: tMorning });
    // Cancel in the evening when origId is no longer in its window
    const cancelled = cancelQueueJump(jumped, { nowMs: tEvening, rng: () => 0 });
    expect(cancelled.manualTaskId).toBeNull();
    expect(cancelled.currentTaskId).not.toBe(origId);
    // Out-of-window original task stays preserved in deferredTaskIds for its next valid window
    expect(cancelled.deferredTaskIds).toContain(origId);
  });
});

describe('public tasks & live-linked import', () => {
  it('toggles own task between private and public with a stable publicId', () => {
    const state = createDefaultState({ nowMs: Date.UTC(2026, 11, 29, 2, 0, 0) });
    const targetId = state.tasks[0].id;

    const pub = toggleTaskPublic(state, targetId, () => 'pub_fixed_001');
    expect(pub.isPublic).toBe(true);
    const updated = pub.state.tasks.find((t) => t.id === targetId)!;
    expect(updated.isPublic).toBe(true);
    expect(updated.publicId).toBe('pub_fixed_001');

    const priv = toggleTaskPublic(pub.state, targetId);
    expect(priv.isPublic).toBe(false);
    const reverted = priv.state.tasks.find((t) => t.id === targetId)!;
    expect(reverted.isPublic).toBeUndefined();
    expect(reverted.publicId).toBeUndefined();
  });

  it('imports a public task as a live link and prevents duplicate or self imports', () => {
    const ownerState = createDefaultState({ nowMs: Date.UTC(2026, 11, 29, 2, 0, 0) });
    const published = toggleTaskPublic(ownerState, ownerState.tasks[0].id, () => 'pub_abc');
    const pubDef = extractPublicTaskDefinition(published.task!);
    const record = {
      publicId: 'pub_abc',
      ownerName: '原作者',
      isMine: false,
      updatedAt: Date.now(),
      task: pubDef
    };

    const selfTry = importPublicTask(published.state, { ...record, isMine: true });
    expect(selfTry.ok).toBe(false);

    const userState = createDefaultState({ nowMs: Date.UTC(2026, 11, 29, 2, 0, 0) });
    const imported = importPublicTask(userState, record);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.task.sourcePublicId).toBe('pub_abc');
    expect(imported.task.sourceOwnerName).toBe('原作者');

    const dupTry = importPublicTask(imported.state, record);
    expect(dupTry.ok).toBe(false);

    // Linked tasks cannot be toggled public by the subscriber
    const toggleLinked = toggleTaskPublic(imported.state, imported.task.id);
    expect(toggleLinked.isPublic).toBe(false);
    expect(toggleLinked.state).toBe(imported.state);
  });

  it('propagates owner edits and deletions to linked subscriber tasks while preserving local stats', () => {
    const userState = createDefaultState({ nowMs: Date.UTC(2026, 11, 29, 2, 0, 0) });
    const baseDef = extractPublicTaskDefinition(userState.tasks[0]);
    const imported = importPublicTask(userState, {
      publicId: 'pub_live_1',
      ownerName: '旧昵称',
      isMine: false,
      updatedAt: 1000,
      task: baseDef
    });
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    const linkedId = imported.task.id;
    const stateWithHistory: Record<string, unknown> = {
      ...imported.state,
      currentTaskId: linkedId,
      timer: { taskId: linkedId, totalSec: baseDef.minutes * 60, remaining: 100, endsAt: null },
      tasks: imported.state.tasks.map((t) =>
        t.id === linkedId ? { ...t, completedCount: 7, lastDoneAt: 123456 } : t
      ),
      ledger: [{ id: 1, title: baseDef.title, amount: baseDef.coins, at: '2026-12-29 10:00', taskId: linkedId }]
    };

    // 1) Owner edits title, minutes, and rate
    const editedDef = {
      ...baseDef,
      title: '新版冥想指令',
      minutes: 25,
      ratePerMin: 8,
      coins: 200
    };
    const editedMap = new Map([['pub_live_1', { ownerName: '新昵称', task: editedDef }]]);
    const afterEdit = reconcileLinkedTasksOnRecord(stateWithHistory, editedMap);
    expect(afterEdit.changed).toBe(true);
    const syncedTask = (afterEdit.state.tasks as Array<Record<string, unknown>>).find(
      (t) => t.id === linkedId
    )!;
    expect(syncedTask.title).toBe('新版冥想指令');
    expect(syncedTask.minutes).toBe(25);
    expect(syncedTask.coins).toBe(200);
    expect(syncedTask.sourceOwnerName).toBe('新昵称');
    expect(syncedTask.completedCount).toBe(7);
    expect(syncedTask.lastDoneAt).toBe(123456);
    expect((afterEdit.state.ledger as Array<Record<string, unknown>>)[0].title).toBe('新版冥想指令');
    expect(afterEdit.state.timer).toBeNull();

    // 2) Owner deletes or unpublishes -> removed from subscriber and currentTaskId re-picked
    const afterDelete = reconcileLinkedTasksOnRecord(afterEdit.state, new Map());
    expect(afterDelete.changed).toBe(true);
    const remainingTasks = afterDelete.state.tasks as Array<Record<string, unknown>>;
    expect(remainingTasks.some((t) => t.id === linkedId)).toBe(false);
    expect(afterDelete.state.currentTaskId).not.toBe(linkedId);
    expect(Number(afterDelete.state.currentTaskId)).toBeGreaterThan(0);
  });
});

describe('imported task edit detaching and default zhan-zhuang task', () => {
  it('keeps sourcePublicId intact when editTask is called without actual changes', () => {
    const imported = makeTask({
      id: 501,
      title: '站桩',
      desc: '姿势松沉，结束搓手浴面收功。',
      minutes: 10,
      ratePerMin: 5,
      coins: 50,
      startTime: '06:00',
      endTime: '20:00',
      timeWindows: [{ startTime: '06:00', endTime: '20:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'multi',
      minIntervalMinutes: 1200,
      skipLunchBreak: true,
      sourcePublicId: 'sys_zhan_zhuang',
      sourceOwnerName: '官方',
      completedCount: 3
    });
    const state = makeState({ tasks: [imported], currentTaskId: 501 });
    const unchangedPatch = {
      title: '站桩',
      desc: '姿势松沉，结束搓手浴面收功。',
      minutes: 10,
      ratePerMin: 5,
      startTime: '06:00',
      endTime: '20:00',
      timeWindows: [{ startTime: '06:00', endTime: '20:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'multi' as const,
      minIntervalMinutes: 1200,
      skipLunchBreak: true
    };
    expect(hasTaskInputChanged(imported, unchangedPatch)).toBe(false);
    const next = editTask(state, 501, unchangedPatch);
    expect(next).toBe(state);
    expect(next.tasks[0].sourcePublicId).toBe('sys_zhan_zhuang');
    expect(next.tasks[0].sourceOwnerName).toBe('官方');
  });

  it('detaches imported task into own private task when any field is modified', () => {
    const imported = makeTask({
      id: 502,
      title: '站桩',
      desc: '姿势松沉，结束搓手浴面收功。',
      minutes: 10,
      ratePerMin: 5,
      coins: 50,
      startTime: '06:00',
      endTime: '20:00',
      timeWindows: [{ startTime: '06:00', endTime: '20:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'multi',
      minIntervalMinutes: 1200,
      skipLunchBreak: true,
      sourcePublicId: 'sys_zhan_zhuang',
      sourceOwnerName: '官方',
      completedCount: 4
    });
    const state = makeState({
      tasks: [imported],
      currentTaskId: 502,
      ledger: [{ id: 1, title: '站桩', amount: 50, at: '2026-12-14 08:00', taskId: 502 }]
    });
    const modifiedPatch = {
      title: '晨间站桩',
      desc: '姿势松沉，结束搓手浴面收功。',
      minutes: 15,
      ratePerMin: 5,
      startTime: '06:00',
      endTime: '20:00',
      timeWindows: [{ startTime: '06:00', endTime: '20:00' }],
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      repeatMode: 'multi' as const,
      minIntervalMinutes: 1200,
      skipLunchBreak: true
    };
    expect(hasTaskInputChanged(imported, modifiedPatch)).toBe(true);
    const next = editTask(state, 502, modifiedPatch);
    const updated = next.tasks[0];
    expect(updated.sourcePublicId).toBeUndefined();
    expect(updated.sourceOwnerName).toBeUndefined();
    expect(updated.isPublic).toBe(false);
    expect(updated.title).toBe('晨间站桩');
    expect(updated.minutes).toBe(15);
    expect(updated.coins).toBe(75);
    expect(updated.completedCount).toBe(4);
    expect(next.ledger[0].title).toBe('晨间站桩');
  });

  it('uses updated 10-minute 06:00-20:00 站桩 config in both default and curated tasks', () => {
    const defTask = DEFAULT_TASKS.find((t) => t.id === 2)!;
    expect(defTask.title).toBe('站桩');
    expect(defTask.minutes).toBe(10);
    expect(defTask.coins).toBe(50);
    expect(defTask.startTime).toBe('06:00');
    expect(defTask.endTime).toBe('20:00');

    const curated = CURATED_PUBLIC_TASKS.find((t) => t.publicId === 'sys_zhan_zhuang')!;
    expect(curated.task.title).toBe('站桩');
    expect(curated.task.minutes).toBe(10);
    expect(curated.task.coins).toBe(50);
    expect(curated.task.startTime).toBe('06:00');
    expect(curated.task.endTime).toBe('20:00');
    expect(curated.task.timeWindows).toEqual([{ startTime: '06:00', endTime: '20:00' }]);
  });
});

describe('temporary duration override reward calculation', () => {
  it('settles reward based on active timer totalSec instead of task default minutes', () => {
    const task = makeTask({
      id: 601,
      title: '站桩',
      minutes: 10,
      ratePerMin: 5,
      coins: 50
    });
    const state = makeState({
      tasks: [task],
      currentTaskId: 601,
      streak: 0,
      coins: 0,
      timer: {
        taskId: 601,
        totalSec: 25 * 60,
        remaining: 0,
        endsAt: null
      }
    });
    const res = completeCurrentDirective(state, { nowMs: MON_10_00_CN });
    expect(res).not.toBeNull();
    expect(res!.reward).toBe(125);
    expect(res!.entry.amount).toBe(125);
    expect(res!.state.coins).toBe(125);
    expect(res!.completedTask.minutes).toBe(25);
  });

  it('applies streak bonus on top of overridden duration reward', () => {
    const task = makeTask({
      id: 602,
      title: '正念冥想',
      minutes: 10,
      ratePerMin: 10,
      coins: 100
    });
    const state = makeState({
      tasks: [task],
      currentTaskId: 602,
      streak: 10,
      coins: 0,
      timer: {
        taskId: 602,
        totalSec: 5 * 60,
        remaining: 0,
        endsAt: null
      }
    });
    const res = completeCurrentDirective(state, { nowMs: MON_10_00_CN });
    expect(res).not.toBeNull();
    // 5 min * 10 = 50, streak 10 => +10% => 55
    expect(res!.reward).toBe(55);
    expect(res!.entry.amount).toBe(55);
  });
});
