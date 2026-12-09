export type ThemeMode = 'system' | 'dark' | 'light';
export type ResolvedThemeMode = 'dark' | 'light';
export type AccentTheme = 'gold' | 'cyber' | 'moss' | 'clay' | 'mist' | 'mauve';
export type StyleTheme = AccentTheme;

export interface ThemeOption {
  key: AccentTheme;
  label: string;
  swatch: string;
}

export const MODE_OPTIONS: { key: ThemeMode; label: string }[] = [
  { key: 'system', label: '跟随系统' },
  { key: 'dark', label: '深色' },
  { key: 'light', label: '浅色' }
];

export const MODE_BG: Record<ResolvedThemeMode, string> = {
  dark: '#0B0C0F',
  light: '#F6F6F7'
};

export const ACCENT_OPTIONS: ThemeOption[] = [
  { key: 'gold', label: '曜金', swatch: '#C9A24B' },
  { key: 'cyber', label: '青石', swatch: '#4FACB8' },
  { key: 'moss', label: '松烟', swatch: '#78A388' },
  { key: 'clay', label: '陶土', swatch: '#C78672' },
  { key: 'mist', label: '雾蓝', swatch: '#7296BA' },
  { key: 'mauve', label: '藕灰', swatch: '#A88AA2' }
];

export const THEME_OPTIONS = ACCENT_OPTIONS;

const LEGACY_LIGHT_STYLES = new Set(['oat', 'mist', 'mauve']);
const LEGACY_DARK_STYLES = new Set(['gold', 'cyber', 'moss', 'clay']);

export function normalizeStyleTheme(raw: unknown): AccentTheme {
  if (raw === 'oat') return 'gold';
  return ACCENT_OPTIONS.some((t) => t.key === raw) ? (raw as AccentTheme) : 'mist';
}

export function normalizeThemeMode(rawMode: unknown, rawLegacyStyle?: unknown): ThemeMode {
  if (rawMode === 'system' || rawMode === 'dark' || rawMode === 'light') {
    return rawMode;
  }
  if (typeof rawLegacyStyle === 'string') {
    if (LEGACY_LIGHT_STYLES.has(rawLegacyStyle)) return 'light';
    if (LEGACY_DARK_STYLES.has(rawLegacyStyle)) return 'dark';
  }
  return 'system';
}

export type Slot = 'morning' | 'day' | 'evening';
export type WindowKey = Slot;
export const ALL_SLOTS: Slot[] = ['morning', 'day', 'evening'];

export interface TaskItem {
  id: number;
  title: string;
  desc: string;
  minutes: number;
  coins: number;
  slots: Slot[];
  doneDate?: string;
  completedCount?: number;
}

export interface LedgerEntry {
  id: number;
  title: string;
  amount: number; // 带符号，正为加钱，负为扣钱
  at: string; // YYYY-MM-DD HH:mm
}

export interface DemeritItem {
  id: number;
  title: string;
  cost: number;
  at: string; // 记录时间 YYYY-MM-DD HH:mm
}

export interface MistakeItem {
  id: number;
  title: string;
  cost: number;
  todayDate?: string;
  todayCount?: number;
  totalCount?: number;
}

export interface TimerState {
  taskId: number;
  totalSec: number;
  remaining: number;
  endsAt: number | null;
}

export interface HostState {
  name: string;
  themeMode: ThemeMode;
  style: StyleTheme;
  sound: boolean;
  coins: number;
  completed: number;
  streak: number;
  directiveSeq: number;
  currentTaskId: number;
  poolVer: number;
  rerollDate: string;
  rerollCount: number;
  rerollLockedId: number | null;
  lastWindow: WindowKey;
  pending: Record<WindowKey, number | null>;
  tasks: TaskItem[];
  demerits: DemeritItem[];
  mistakes: MistakeItem[];
  mistakesTouched?: boolean;
  ledger: LedgerEntry[];
  timer: TimerState | null;
  booted: boolean;
  bootDate: string;
}

export const CONFIG = {
  storageKey: 'host_system_state_v2',
  legacyStorageKey: 'host_system_state_v1',
  poolVer: 5,
  rerollMax: 3
} as const;

export const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 1,
    title: '正念冥想 10 分钟',
    desc: '专注呼吸，走神温和拉回。',
    minutes: 10,
    slots: ['evening'],
    coins: 100,
    completedCount: 0
  },
  {
    id: 2,
    title: '站桩 20 分钟（含完整收功）',
    desc: '姿势松沉，结束搓手浴面收功。',
    minutes: 20,
    slots: ['morning'],
    coins: 100,
    completedCount: 0
  },
  {
    id: 3,
    title: '完整八部金刚功一套',
    desc: '全套做完不可省略，做好收功。',
    minutes: 15,
    slots: ['morning'],
    coins: 75,
    completedCount: 0
  },
  {
    id: 4,
    title: '按摩太溪穴 4 分钟',
    desc: '左右各 2 分钟，以酸胀感为准。',
    minutes: 4,
    slots: ['morning', 'day', 'evening'],
    coins: 20,
    completedCount: 0
  },
  {
    id: 5,
    title: '30 分钟力量 + 有氧训练',
    desc: '力量 20 分钟 + 有氧 10 分钟，训练不玩手机，补水。',
    minutes: 30,
    slots: ['morning', 'day'],
    coins: 120,
    completedCount: 0
  },
  {
    id: 6,
    title: '22 点前熄灯入睡',
    desc: '21:30 躺平，21:45 停止信息输入，手机远离。',
    minutes: 0,
    slots: ['evening'],
    coins: 150,
    completedCount: 0
  },
  {
    id: 7,
    title: '深度专注核心事项 45 分钟',
    desc: '隔绝干扰，专注单一关键事务。',
    minutes: 45,
    slots: ['morning', 'day'],
    coins: 450,
    completedCount: 0
  }
];

export const DEFAULT_MISTAKES: MistakeItem[] = [
  { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 },
  { id: 2, title: '刷短视频', cost: 30, todayDate: '', todayCount: 0, totalCount: 0 }
];

export function createDefaultState(): HostState {
  const tasks = DEFAULT_TASKS.map((t) => ({ ...t }));
  const win = windowNow();
  return {
    name: '宿主',
    themeMode: 'system',
    style: 'mist',
    sound: true,
    coins: 0,
    completed: 0,
    streak: 0,
    directiveSeq: 1,
    currentTaskId: pickNextTask(tasks, win, 0),
    poolVer: CONFIG.poolVer,
    rerollDate: todayStr(),
    rerollCount: 0,
    rerollLockedId: null,
    lastWindow: win ?? 'evening',
    pending: { morning: null, day: null, evening: null },
    tasks,
    demerits: [],
    mistakes: DEFAULT_MISTAKES.map((m) => ({ ...m })),
    mistakesTouched: false,
    ledger: [],
    timer: null,
    booted: false,
    bootDate: ''
  };
}

// 当前所处时段；23:00–06:00 不属于任何时段，返回 null（不下发指令）
export function windowNow(d: Date = new Date()): Slot | null {
  const h = d.getHours();
  const m = d.getMinutes();
  if (h >= 6 && h < 12) return 'morning';
  if (h >= 12 && (h < 21 || (h === 21 && m < 30))) return 'day';
  if ((h === 21 && m >= 30) || h === 22) return 'evening';
  return null;
}

export function slotLabel(slot: Slot): string {
  return slot === 'morning' ? '早' : slot === 'day' ? '下午' : '晚';
}

export function slotsLabel(slots: Slot[]): string {
  return ALL_SLOTS.filter((s) => slots.includes(s))
    .map(slotLabel)
    .join('·');
}

export function taskInWindow(t: TaskItem, win: Slot | null): boolean {
  if (!win) return false;
  const slots = t.slots && t.slots.length ? t.slots : ALL_SLOTS;
  return slots.includes(win);
}

// 抽下一条：本时段 + 今天没做过；没有可抽返回 0（待机）
export function pickNextTask(tasks: TaskItem[], win: Slot | null, excludeId: number): number {
  if (!win) return 0;
  const today = todayStr();
  const pool = tasks.filter(
    (t) => t.id !== excludeId && taskInWindow(t, win) && t.doneDate !== today
  );
  if (!pool.length) return 0;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

// 记过历史首次补进账本（只补一次，用 at 去重）
export function backfillLedger(state: HostState): HostState {
  if (state.ledger.length || !state.demerits.length) return state;
  return {
    ...state,
    ledger: state.demerits.map((d) => ({
      id: d.id,
      title: d.title,
      amount: -Math.abs(d.cost),
      at: d.at
    }))
  };
}

export interface PeriodSummary {
  income: number;
  incomeCount: number;
  outcome: number;
  net: number;
  entries: LedgerEntry[];
}

// from 为 'week'(本周一 00:00 起) 或 'month'(本月 1 日 00:00 起)
export function summarize(ledger: LedgerEntry[], from: 'week' | 'month'): PeriodSummary {
  const d = new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (from === 'week') {
    const day = start.getDay() === 0 ? 6 : start.getDay() - 1; // 周一为起点
    start.setDate(start.getDate() - day);
  } else {
    start.setDate(1);
  }
  const p = (n: number) => String(n).padStart(2, '0');
  const startKey = `${start.getFullYear()}-${p(start.getMonth() + 1)}-${p(start.getDate())}`;
  const entries = ledger
    .filter((e) => e.at.slice(0, 10) >= startKey)
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const income = entries.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const outcome = -entries.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0);
  return {
    income,
    incomeCount: entries.filter((e) => e.amount > 0).length,
    outcome,
    net: income - outcome,
    entries
  };
}

export function nowStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function normalizeHostState(raw: unknown): HostState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const rawV2 = raw as Record<string, unknown>;
  const rawMistakes = Array.isArray(rawV2.mistakes) ? (rawV2.mistakes as MistakeItem[]) : null;
  const mistakesTouched = Boolean(rawV2.mistakesTouched);
  const mistakes =
    rawMistakes && (rawMistakes.length > 0 || mistakesTouched)
      ? rawMistakes
      : DEFAULT_MISTAKES.map((m) => ({ ...m }));

  const merged: HostState = {
    ...base,
    ...(rawV2 as Partial<HostState>),
    themeMode: normalizeThemeMode(rawV2.themeMode, rawV2.style),
    style: normalizeStyleTheme(rawV2.style),
    coins: Number.isFinite(Number(rawV2.coins)) ? Number(rawV2.coins) : 0,
    tasks: Array.isArray(rawV2.tasks) && rawV2.tasks.length > 0 ? (rawV2.tasks as TaskItem[]) : base.tasks,
    demerits: Array.isArray(rawV2.demerits) ? (rawV2.demerits as DemeritItem[]) : [],
    mistakes,
    mistakesTouched,
    bootDate: typeof rawV2.bootDate === 'string' ? rawV2.bootDate : '',
    ledger: Array.isArray(rawV2.ledger)
      ? rawV2.ledger.map((e: { type?: string; amount: number; id?: number; title?: string; at?: string }) => ({
          id: Number(e.id ?? Date.now()),
          title: String(e.title ?? ''),
          amount:
            e.type === 'earn'
              ? Math.abs(e.amount)
              : e.type
                ? -Math.abs(e.amount)
                : Number(e.amount),
          at: String(e.at ?? '')
        }))
      : []
  };

  if (!merged.tasks.some((t) => t.id === merged.currentTaskId)) {
    merged.currentTaskId = merged.tasks[0]?.id ?? 1;
  }

  // 预设升级：内置指令刷新赏金与时段，自定义指令补时段，完成次数保留
  const storedVer = Number(rawV2.poolVer ?? 1);
  if (storedVer < 5) {
    // 内置指令池换成新版 7 条：保留自建指令（id ≥ 100）与赏金、完成统计
    const custom = merged.tasks.filter((t) => t.id >= 100);
    merged.tasks = [...DEFAULT_TASKS.map((d) => ({ ...d })), ...custom];
    merged.pending = { morning: null, day: null, evening: null };
    merged.currentTaskId = 0;
    merged.lastWindow = windowNow() ?? 'evening';
    merged.poolVer = CONFIG.poolVer;
  } else if (storedVer < CONFIG.poolVer) {
    const toSlots = (t: TaskItem): Slot[] => {
      if (Array.isArray(t.slots) && t.slots.length) return t.slots;
      const legacy = (t as unknown as { slot?: string }).slot;
      if (legacy === 'morning') return ['morning'];
      if (legacy === 'evening') return ['evening'];
      return [...ALL_SLOTS];
    };
    merged.tasks = merged.tasks.map((t) => {
      const def = DEFAULT_TASKS.find((d) => d.id === t.id);
      if (def) return { ...t, coins: def.coins, slots: def.slots };
      return { ...t, slots: toSlots(t) };
    });
    merged.poolVer = CONFIG.poolVer;
    // 时段机制上线：旧当前指令归入对应时段待办，重新按当前时段派发
    merged.pending = { morning: null, day: null, evening: null };
    const cur = merged.tasks.find((t) => t.id === merged.currentTaskId);
    if (cur && cur.doneDate !== todayStr()) {
      const win = cur.slots && cur.slots.length === 1 ? cur.slots[0] : windowNow();
      if (win) merged.pending[win] = cur.id;
    }
    merged.currentTaskId = 0;
    merged.lastWindow = windowNow() ?? 'evening';
  }

  const rawTimer = rawV2.timer as Partial<TimerState> | null | undefined;
  merged.timer =
    rawTimer &&
    Number.isFinite(Number(rawTimer.taskId)) &&
    Number.isFinite(Number(rawTimer.totalSec)) &&
    Number.isFinite(Number(rawTimer.remaining))
      ? {
          taskId: Number(rawTimer.taskId),
          totalSec: Number(rawTimer.totalSec),
          remaining: Math.max(0, Number(rawTimer.remaining)),
          endsAt: Number.isFinite(Number(rawTimer.endsAt)) ? Number(rawTimer.endsAt) : null
        }
      : null;
  merged.rerollLockedId = Number.isFinite(Number(rawV2.rerollLockedId))
    ? Number(rawV2.rerollLockedId)
    : null;
  merged.pending = merged.pending || { morning: null, day: null, evening: null };
  merged.lastWindow = merged.lastWindow || windowNow() || 'evening';
  // 重抽次数每日重置
  if (merged.rerollDate !== todayStr()) {
    merged.rerollDate = todayStr();
    merged.rerollCount = 0;
    merged.rerollLockedId = null;
  }

  return backfillLedger(merged);
}

export function hasLocalHostState(): boolean {
  try {
    return Boolean(localStorage.getItem(CONFIG.storageKey));
  } catch {
    return false;
  }
}

export function loadHostState(): HostState {
  const base = createDefaultState();
  try {
    const rawV2 = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    if (rawV2 && typeof rawV2 === 'object') {
      const merged = normalizeHostState(rawV2);
      saveHostState(merged);
      return merged;
    }

    // 兼容迁移 v1 用户的称谓、风格与自定义任务
    const rawV1 = JSON.parse(localStorage.getItem(CONFIG.legacyStorageKey) || 'null');
    if (rawV1 && typeof rawV1 === 'object') {
      const customV1: TaskItem[] = Array.isArray(rawV1.tasks)
        ? rawV1.tasks
            .filter((t: { id?: number }) => t && (t.id ?? 0) > 30)
            .map((t: { id: number; title: string; desc?: string; exp?: number }) => ({
              id: t.id,
              title: t.title,
              desc: t.desc || '按系统指令完成本项行动。',
              minutes: 15,
              coins: Math.max(10, Number(t.exp ?? 20)),
              slots: [...ALL_SLOTS],
              completedCount: 0
            }))
        : [];
      return {
        ...base,
        name: rawV1.name || base.name,
        themeMode: normalizeThemeMode(undefined, rawV1.style),
        style: normalizeStyleTheme(rawV1.style),
        sound: rawV1.sound !== false,
        tasks: base.tasks.concat(customV1)
      };
    }

    return base;
  } catch {
    return base;
  }
}

export function saveHostState(state: HostState): void {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
