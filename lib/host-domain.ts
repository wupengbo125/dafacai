export type ThemeMode = 'system' | 'dark' | 'light';
export type ResolvedThemeMode = 'dark' | 'light';

export type TieredBaseSkin =
  | 'celestial'
  | 'amethyst'
  | 'lab_halo'
  | 'lab_canola'
  | 'lab_cow'
  | 'lab_cloud';

export type BaseVisualTheme =
  | 'qianzhuang'
  | 'cyber'
  | 'moss'
  | 'mist'
  | 'mauve'
  | TieredBaseSkin;

export type AccentTheme =
  | BaseVisualTheme
  | `${TieredBaseSkin}_legendary`
  | `${TieredBaseSkin}_mythic`;
export type StyleTheme = AccentTheme;

export type RarityTier = 'epic' | 'legendary' | 'mythic';

export type SoundTheme = 'jade' | 'chime' | 'celestial';

export type MythicalSpiritKey = 'fox' | 'crane' | 'phoenix' | 'dragon';
export type SystemSpiritKey =
  | 'mycat'
  | 'orb'
  | 'scroll'
  | 'lantern'
  | 'sword'
  | 'mech'
  | 'cloud'
  | 'tea'
  | 'coin'
  | 'butterfly'
  | 'butterfly_dress'
  | 'clock';
export type SpiritKey = MythicalSpiritKey | SystemSpiritKey;

export interface CompanionState {
  spirit: SpiritKey | null;
  hidden?: boolean;
}

export type RepeatMode = 'once' | 'multi';

export const ALL_WEEKDAYS: number[] = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAY_OPTIONS: { day: number; label: string }[] = [
  { day: 1, label: '一' },
  { day: 2, label: '二' },
  { day: 3, label: '三' },
  { day: 4, label: '四' },
  { day: 5, label: '五' },
  { day: 6, label: '六' },
  { day: 0, label: '日' }
];

export interface TimeWindow {
  startTime: string;
  endTime: string;
}

export const LUNCH_BREAK_WINDOW = {
  startMinutes: 13 * 60,
  endMinutes: 14 * 60,
  label: '13:00–14:00'
} as const;

export type TaskMediaKind = 'image' | 'video' | 'link';

export interface TaskMedia {
  url: string;
  kind: TaskMediaKind;
}

export interface TaskItem {
  id: number;
  title: string;
  desc: string;
  minutes: number;
  ratePerMin: number;
  coins: number;
  startTime: string;
  endTime: string;
  timeWindows?: TimeWindow[];
  weekdays: number[];
  repeatMode: RepeatMode;
  minIntervalMinutes?: number;
  skipLunchBreak?: boolean;
  isPublic?: boolean;
  publicId?: string;
  sourcePublicId?: string;
  sourceOwnerName?: string;
  media?: TaskMedia;
  mediaCleared?: boolean;
  lastDoneAt?: number;
  doneDate?: string;
  todayDate?: string;
  todayCount?: number;
  completedCount?: number;
}

export interface PublicTaskDefinition {
  title: string;
  desc: string;
  minutes: number;
  ratePerMin: number;
  coins: number;
  startTime: string;
  endTime: string;
  timeWindows: TimeWindow[];
  weekdays: number[];
  repeatMode: RepeatMode;
  minIntervalMinutes: number;
  skipLunchBreak: boolean;
  media?: TaskMedia;
}

export interface PublicTaskRecord {
  publicId: string;
  ownerName: string;
  isMine: boolean;
  updatedAt: number;
  task: PublicTaskDefinition;
}

export interface TaskInput {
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
  skipLunchBreak?: boolean;
  media?: TaskMedia | null;
}

export interface LedgerEntry {
  id: number;
  title: string;
  amount: number; // 带符号，正为加钱，负为扣钱
  at: string; // YYYY-MM-DD HH:mm (UTC+8)
  taskId?: number;
  mistakeId?: number;
}

export interface DemeritItem {
  id: number;
  title: string;
  cost: number;
  at: string;
}

export const SYSTEM_INACTIVE_MISTAKE = {
  id: 9001,
  title: '当天未做任务',
  cost: 100
} as const;

export interface MistakeItem {
  id: number;
  title: string;
  cost: number;
  system?: boolean;
  todayDate?: string;
  todayCount?: number;
  totalCount?: number;
}

export interface TimerState {
  taskId: number;
  totalSec: number;
  remaining: number;
  endsAt: number | null;
  prepEndsAt?: number | null;
}

export interface HostState {
  name: string;
  themeMode: ThemeMode;
  style: StyleTheme;
  sound: boolean;
  soundTheme: SoundTheme;
  coins: number;
  completed: number;
  streak: number;
  directiveSeq: number;
  currentTaskId: number;
  manualTaskId?: number | null;
  deferredTaskIds: number[];
  poolVer: number;
  rerollDate: string;
  rerollCount: number;
  rerollLockedId: number | null;
  tasks: TaskItem[];
  demerits: DemeritItem[];
  mistakes: MistakeItem[];
  mistakesTouched?: boolean;
  ledger: LedgerEntry[];
  timer: TimerState | null;
  companion: CompanionState;
  booted: boolean;
  bootDate: string;
  lastActivityCheckDate?: string;
}

export interface DomainClock {
  nowMs?: number;
  rng?: () => number;
}

export interface EligibilityChanges {
  styleDowngradedFrom?: StyleTheme;
  soundDowngradedFrom?: SoundTheme;
  spiritDowngradedFrom?: SpiritKey;
  spiritAutoUnlocked?: SpiritKey;
}

export const CONFIG = {
  storageKey: 'host_system_state_v2',
  legacyStorageKey: 'host_system_state_v1',
  poolVer: 5,
  rerollMax: 3,
  rerollBaseCost: 20
} as const;

export const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 1,
    title: '正念冥想 10 分钟',
    desc: '专注呼吸，走神温和拉回。',
    minutes: 10,
    ratePerMin: 10,
    coins: 100,
    startTime: '21:00',
    endTime: '23:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  },
  {
    id: 2,
    title: '站桩',
    desc: '姿势松沉，结束搓手浴面收功。',
    minutes: 10,
    ratePerMin: 5,
    coins: 50,
    startTime: '06:00',
    endTime: '20:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  },
  {
    id: 3,
    title: '完整八部金刚功一套',
    desc: '全套做完不可省略，做好收功。',
    minutes: 15,
    ratePerMin: 5,
    coins: 75,
    startTime: '06:00',
    endTime: '12:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  },
  {
    id: 4,
    title: '按摩太溪穴 4 分钟',
    desc: '左右各 2 分钟，以酸胀感为准。',
    minutes: 4,
    ratePerMin: 5,
    coins: 20,
    startTime: '06:00',
    endTime: '23:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 0,
    completedCount: 0
  },
  {
    id: 5,
    title: '30 分钟力量 + 有氧训练',
    desc: '力量 20 分钟 + 有氧 10 分钟，训练不玩手机，补水。',
    minutes: 30,
    ratePerMin: 4,
    coins: 120,
    startTime: '06:00',
    endTime: '21:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  },
  {
    id: 6,
    title: '22 点前熄灯入睡',
    desc: '21:30 躺平，21:45 停止信息输入，手机远离。',
    minutes: 15,
    ratePerMin: 10,
    coins: 150,
    startTime: '21:30',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  },
  {
    id: 7,
    title: '深度专注核心事项 45 分钟',
    desc: '隔绝干扰，专注单一关键事务。',
    minutes: 45,
    ratePerMin: 10,
    coins: 450,
    startTime: '06:00',
    endTime: '21:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  },
  {
    id: 8,
    title: '踮脚提踵 100 次',
    desc: '站直脆弹起落，刺激小腿泵血，可分组完成。',
    minutes: 2,
    ratePerMin: 10,
    coins: 20,
    startTime: '07:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 180,
    completedCount: 0
  },
  {
    id: 9,
    title: '靠墙静蹲 3 分钟',
    desc: '大腿与地面平行、膝盖不过脚尖，可分组累计。',
    minutes: 3,
    ratePerMin: 10,
    coins: 30,
    startTime: '07:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 360,
    completedCount: 0
  },
  {
    id: 10,
    title: '原地开合跳 3 分钟',
    desc: '轻微出汗即可，快速提神促循环。',
    minutes: 3,
    ratePerMin: 10,
    coins: 30,
    startTime: '07:00',
    endTime: '21:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 240,
    completedCount: 0
  },
  {
    id: 11,
    title: '深蹲 50 次',
    desc: '分组完成，核心收紧、膝盖对准脚尖。',
    minutes: 0,
    ratePerMin: 30,
    coins: 30,
    startTime: '07:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 360,
    completedCount: 0
  },
  {
    id: 12,
    title: '俯卧撑 30 次',
    desc: '动作标准不塌腰，可分组完成。',
    minutes: 0,
    ratePerMin: 30,
    coins: 30,
    startTime: '07:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 360,
    completedCount: 0
  },
  {
    id: 13,
    title: '卷腹 30 次',
    desc: '核心发力不靠脖子硬拉（也可替换为仰卧起坐）。',
    minutes: 0,
    ratePerMin: 25,
    coins: 25,
    startTime: '07:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 360,
    completedCount: 0
  },
  {
    id: 14,
    title: '平板支撑 2 分钟',
    desc: '可分 2 组完成，收紧腹部与臀部不塌腰。',
    minutes: 2,
    ratePerMin: 15,
    coins: 30,
    startTime: '07:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 360,
    completedCount: 0
  },
  {
    id: 16,
    title: '颈肩拉伸 5 分钟',
    desc: '绕肩、斜方肌拉伸与缩下巴，对抗低头看屏。',
    minutes: 5,
    ratePerMin: 5,
    coins: 25,
    startTime: '08:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 180,
    completedCount: 0
  },
  {
    id: 17,
    title: '贴墙站立 10 分钟',
    desc: '后脑勺、肩、臀、脚跟贴墙，改善含胸驼背。',
    minutes: 10,
    ratePerMin: 5,
    coins: 50,
    startTime: '07:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  },
  {
    id: 18,
    title: '远离屏幕远眺 3 分钟',
    desc: '望向 6 米外景物放松睫状肌，顺便喝口水。',
    minutes: 3,
    ratePerMin: 5,
    coins: 15,
    startTime: '08:00',
    endTime: '22:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 120,
    completedCount: 0
  },
  {
    id: 19,
    title: '早起喝温水 300ml',
    desc: '起床后先补水，唤醒代谢。',
    minutes: 0,
    ratePerMin: 15,
    coins: 15,
    startTime: '06:00',
    endTime: '10:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'multi',
    minIntervalMinutes: 1200,
    completedCount: 0
  }
];

export const DEFAULT_MISTAKES: MistakeItem[] = [
  { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 },
  { id: 2, title: '刷短视频', cost: 30, todayDate: '', todayCount: 0, totalCount: 0 }
];

export function isSystemMistake(m: Pick<MistakeItem, 'id' | 'system'>): boolean {
  return Boolean(m.system) || m.id === SYSTEM_INACTIVE_MISTAKE.id;
}

export function ensureSystemMistakes(mistakes: MistakeItem[]): MistakeItem[] {
  const last = mistakes[mistakes.length - 1];
  const alreadyCanonical =
    last !== undefined &&
    last.id === SYSTEM_INACTIVE_MISTAKE.id &&
    last.title === SYSTEM_INACTIVE_MISTAKE.title &&
    last.cost === SYSTEM_INACTIVE_MISTAKE.cost &&
    last.system === true &&
    typeof last.todayDate === 'string' &&
    typeof last.todayCount === 'number' &&
    typeof last.totalCount === 'number' &&
    mistakes.findIndex((m) => m.id === SYSTEM_INACTIVE_MISTAKE.id) === mistakes.length - 1;
  if (alreadyCanonical) return mistakes;

  let existing: MistakeItem | undefined;
  const userMistakes: MistakeItem[] = [];
  for (const m of mistakes) {
    if (m.id === SYSTEM_INACTIVE_MISTAKE.id) {
      if (!existing) existing = m;
    } else {
      userMistakes.push(m);
    }
  }
  return [
    ...userMistakes,
    {
      id: SYSTEM_INACTIVE_MISTAKE.id,
      title: SYSTEM_INACTIVE_MISTAKE.title,
      cost: SYSTEM_INACTIVE_MISTAKE.cost,
      system: true,
      todayDate: existing?.todayDate ?? '',
      todayCount: existing?.todayCount ?? 0,
      totalCount: existing?.totalCount ?? 0
    }
  ];
}

function isSystemMistakeSelector(
  target: MistakeItem | undefined,
  selector: { id?: number; title?: string }
): boolean {
  return (
    (target !== undefined && isSystemMistake(target)) ||
    selector.id === SYSTEM_INACTIVE_MISTAKE.id ||
    selector.title?.trim() === SYSTEM_INACTIVE_MISTAKE.title
  );
}

// ── 基础数值与 UTC+8 时间基准 ──────────────────────────────────────

const CN_OFFSET_MS = 8 * 3600_000;

export function round2(n: number): number {
  const r = Math.round(n * 100) / 100;
  return r === 0 ? 0 : r;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toTimestamp(tsOrDate?: number | Date): number {
  if (tsOrDate instanceof Date) return tsOrDate.getTime();
  if (typeof tsOrDate === 'number' && Number.isFinite(tsOrDate)) return tsOrDate;
  return Date.now();
}

export function getCNDate(tsOrDate?: number | Date): Date {
  return new Date(toTimestamp(tsOrDate) + CN_OFFSET_MS);
}

export function dateKeyCN(tsOrDate?: number | Date): string {
  const d = getCNDate(tsOrDate);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function nowStamp(tsOrDate?: number | Date): string {
  const d = getCNDate(tsOrDate);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

export function todayStr(tsOrDate?: number | Date): string {
  const d = getCNDate(tsOrDate);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
}

export function periodStartKeyCN(
  period: 'today' | 'week' | 'month',
  tsOrDate?: number | Date
): string {
  const d = getCNDate(tsOrDate);
  if (period === 'today') {
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }
  if (period === 'month') {
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-01`;
  }
  const day = d.getUTCDay() === 0 ? 6 : d.getUTCDay() - 1;
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return `${start.getUTCFullYear()}-${pad2(start.getUTCMonth() + 1)}-${pad2(start.getUTCDate())}`;
}

// ── 资格校验与领域不变量 ──────────────────────────────────────────

export interface UnlockThreshold {
  key: string;
  minCoins: number;
}

export const TIERED_STYLE_THRESHOLDS: UnlockThreshold[] = [
  { key: 'lab_canola', minCoins: 300 },
  { key: 'celestial', minCoins: 6_000 },
  { key: 'lab_canola_legendary', minCoins: 12_000 },
  { key: 'lab_cow', minCoins: 20_000 },
  { key: 'lab_canola_mythic', minCoins: 35_000 },
  { key: 'lab_cloud', minCoins: 60_000 },
  { key: 'lab_cow_legendary', minCoins: 100_000 },
  { key: 'amethyst', minCoins: 160_000 },
  { key: 'lab_cow_mythic', minCoins: 250_000 },
  { key: 'celestial_legendary', minCoins: 400_000 },
  { key: 'lab_halo', minCoins: 650_000 },
  { key: 'lab_cloud_legendary', minCoins: 1_000_000 },
  { key: 'celestial_mythic', minCoins: 1_600_000 },
  { key: 'lab_halo_legendary', minCoins: 2_600_000 },
  { key: 'amethyst_legendary', minCoins: 4_000_000 },
  { key: 'lab_cloud_mythic', minCoins: 5_800_000 },
  { key: 'amethyst_mythic', minCoins: 7_800_000 },
  { key: 'lab_halo_mythic', minCoins: 10_000_000 }
];

export const TIERED_SOUND_THRESHOLDS: UnlockThreshold[] = [
  { key: 'chime', minCoins: 50_000 },
  { key: 'celestial', minCoins: 1_200_000 }
];

export const TIERED_SPIRIT_THRESHOLDS: UnlockThreshold[] = [
  { key: 'tea', minCoins: 500 },
  { key: 'fox', minCoins: 8_000 },
  { key: 'cloud', minCoins: 25_000 },
  { key: 'butterfly', minCoins: 60_000 },
  { key: 'scroll', minCoins: 130_000 },
  { key: 'crane', minCoins: 260_000 },
  { key: 'lantern', minCoins: 450_000 },
  { key: 'phoenix', minCoins: 1_000_000 },
  { key: 'sword', minCoins: 1_500_000 },
  { key: 'butterfly_dress', minCoins: 2_800_000 },
  { key: 'coin', minCoins: 3_800_000 },
  { key: 'orb', minCoins: 6_500_000 },
  { key: 'clock', minCoins: 8_000_000 },
  { key: 'mech', minCoins: 8_800_000 },
  { key: 'dragon', minCoins: 9_200_000 }
];

export const FREE_SPIRIT_KEYS = new Set<string>(['mycat']);

export function getStyleMinCoins(key: string): number {
  return TIERED_STYLE_THRESHOLDS.find((t) => t.key === key)?.minCoins ?? 0;
}

export function getSoundMinCoins(key: string): number {
  return TIERED_SOUND_THRESHOLDS.find((t) => t.key === key)?.minCoins ?? 0;
}

export function getSpiritMinCoins(key: string): number {
  return TIERED_SPIRIT_THRESHOLDS.find((t) => t.key === key)?.minCoins ?? 0;
}

const FREE_STYLE_KEYS = new Set<string>(['qianzhuang', 'cyber', 'moss', 'mist', 'mauve']);
const VALID_STYLE_KEYS = new Set<string>([
  ...FREE_STYLE_KEYS,
  ...TIERED_STYLE_THRESHOLDS.map((t) => t.key)
]);
const VALID_SOUND_KEYS = new Set<string>([
  'jade',
  ...TIERED_SOUND_THRESHOLDS.map((t) => t.key)
]);
const VALID_SPIRIT_KEYS = new Set<string>([
  ...FREE_SPIRIT_KEYS,
  ...TIERED_SPIRIT_THRESHOLDS.map((t) => t.key)
]);

const LEGACY_LIGHT_STYLES = new Set(['oat', 'mist', 'mauve']);
const LEGACY_DARK_STYLES = new Set(['gold', 'cyber', 'moss', 'clay']);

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

export function normalizeStyleTheme(raw: unknown): AccentTheme {
  if (raw === 'oat' || raw === 'gold' || raw === 'clay' || raw === 'aurora') return 'qianzhuang';
  return typeof raw === 'string' && VALID_STYLE_KEYS.has(raw) ? (raw as AccentTheme) : 'qianzhuang';
}

export function normalizeSoundTheme(raw: unknown): SoundTheme {
  return typeof raw === 'string' && VALID_SOUND_KEYS.has(raw) ? (raw as SoundTheme) : 'jade';
}

export function normalizeSpiritKey(raw: unknown): SpiritKey | null {
  return typeof raw === 'string' && VALID_SPIRIT_KEYS.has(raw) ? (raw as SpiritKey) : null;
}

export function isStyleUnlocked(key: StyleTheme, coins: number): boolean {
  const min = getStyleMinCoins(key);
  if (min <= 0) return true;
  return Number.isFinite(coins) ? coins >= min : false;
}

export function isSoundUnlocked(key: SoundTheme, coins: number): boolean {
  const min = getSoundMinCoins(key);
  if (min <= 0) return true;
  return Number.isFinite(coins) ? coins >= min : false;
}

export function isSpiritUnlocked(key: SpiritKey, coins: number): boolean {
  const min = getSpiritMinCoins(key);
  if (min <= 0) return true;
  return Number.isFinite(coins) ? coins >= min : false;
}

export function getHighestUnlockedSpirit(coins: number): SpiritKey | null {
  const safe = Number.isFinite(coins) ? coins : 0;
  let best: SpiritKey | null = null;
  for (const item of TIERED_SPIRIT_THRESHOLDS) {
    if (item.minCoins > 0 && safe >= item.minCoins) best = item.key as SpiritKey;
  }
  return best;
}

export function resolveAllowedStyle(
  style: StyleTheme,
  coins: number
): { style: StyleTheme; downgradedFrom?: StyleTheme } {
  const safeCoins = Number.isFinite(coins) ? coins : 0;
  const req = getStyleMinCoins(style);
  if (req <= 0 || safeCoins >= req) {
    return { style };
  }
  let fallback: StyleTheme = 'qianzhuang';
  for (const tier of TIERED_STYLE_THRESHOLDS) {
    if (safeCoins >= tier.minCoins) {
      fallback = tier.key as StyleTheme;
    }
  }
  return { style: fallback, downgradedFrom: style };
}

export function resolveAllowedSoundTheme(
  soundTheme: SoundTheme,
  coins: number
): { soundTheme: SoundTheme; downgradedFrom?: SoundTheme } {
  const safeCoins = Number.isFinite(coins) ? coins : 0;
  const req = getSoundMinCoins(soundTheme);
  if (req <= 0 || safeCoins >= req) {
    return { soundTheme };
  }
  let fallback: SoundTheme = 'jade';
  for (const item of TIERED_SOUND_THRESHOLDS) {
    if (safeCoins >= item.minCoins) {
      fallback = item.key as SoundTheme;
    }
  }
  return { soundTheme: fallback, downgradedFrom: soundTheme };
}

export function resolveAllowedSpirit(
  spirit: SpiritKey | null,
  coins: number
): { spirit: SpiritKey | null; downgradedFrom?: SpiritKey; autoUnlocked?: SpiritKey } {
  const safeCoins = Number.isFinite(coins) ? coins : 0;
  const highest = getHighestUnlockedSpirit(safeCoins);
  if (!spirit) {
    return highest ? { spirit: highest, autoUnlocked: highest } : { spirit: null };
  }
  const req = getSpiritMinCoins(spirit);
  if (req <= 0 || safeCoins >= req) {
    return { spirit };
  }
  return { spirit: highest ?? 'mycat', downgradedFrom: spirit };
}

export function createDefaultCompanion(): CompanionState {
  return { spirit: 'mycat', hidden: false };
}

export function normalizeCompanionState(raw: unknown, coins: number): CompanionState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { spirit: getHighestUnlockedSpirit(coins), hidden: false };
  }
  const obj = raw as Record<string, unknown>;
  const hidden = Boolean(obj.hidden);
  const resolved = resolveAllowedSpirit(normalizeSpiritKey(obj.spirit), coins);
  return {
    spirit: resolved.spirit,
    hidden
  };
}

export function enforceEligibility(
  state: HostState
): { state: HostState; eligibility: EligibilityChanges } {
  const checkedStyle = resolveAllowedStyle(state.style, state.coins);
  const checkedSound = resolveAllowedSoundTheme(state.soundTheme, state.coins);
  const checkedSpirit = resolveAllowedSpirit(state.companion.spirit, state.coins);
  const eligibility: EligibilityChanges = {};
  if (checkedStyle.downgradedFrom) eligibility.styleDowngradedFrom = checkedStyle.downgradedFrom;
  if (checkedSound.downgradedFrom) eligibility.soundDowngradedFrom = checkedSound.downgradedFrom;
  if (checkedSpirit.downgradedFrom) eligibility.spiritDowngradedFrom = checkedSpirit.downgradedFrom;
  if (checkedSpirit.autoUnlocked && !state.companion.hidden) eligibility.spiritAutoUnlocked = checkedSpirit.autoUnlocked;

  if (
    checkedStyle.style === state.style &&
    checkedSound.soundTheme === state.soundTheme &&
    checkedSpirit.spirit === state.companion.spirit
  ) {
    return { state, eligibility };
  }

  return {
    state: {
      ...state,
      style: checkedStyle.style,
      soundTheme: checkedSound.soundTheme,
      companion: { ...state.companion, spirit: checkedSpirit.spirit }
    },
    eligibility
  };
}

/** 供 Worker 处理任意局部/未完整 JSON 状态时复用的资格兜底（保留未知字段） */
export function enforceEligibilityOnRecord(
  rawState: Record<string, unknown>
): Record<string, unknown> {
  const coins = Number.isFinite(Number(rawState.coins)) ? Number(rawState.coins) : 0;
  const next: Record<string, unknown> = { ...rawState };

  if (typeof rawState.style === 'string' && rawState.style) {
    const normalized = normalizeStyleTheme(rawState.style);
    next.style = resolveAllowedStyle(normalized, coins).style;
  }

  const rawSound = typeof rawState.soundTheme === 'string' ? rawState.soundTheme : '';
  if (rawSound === 'tap' || !rawSound) {
    next.soundTheme = 'jade';
  } else if (VALID_SOUND_KEYS.has(rawSound)) {
    next.soundTheme = resolveAllowedSoundTheme(rawSound as SoundTheme, coins).soundTheme;
  }

  const comp = rawState.companion;
  if (comp && typeof comp === 'object' && !Array.isArray(comp)) {
    const compObj = { ...(comp as Record<string, unknown>) };
    const rawSpirit = typeof compObj.spirit === 'string' ? compObj.spirit : '';
    if (!FREE_SPIRIT_KEYS.has(rawSpirit)) {
      const parsed = normalizeSpiritKey(rawSpirit);
      if (!parsed) {
        compObj.spirit = null;
      } else {
        const req = getSpiritMinCoins(parsed);
        compObj.spirit = coins >= req ? parsed : (getHighestUnlockedSpirit(coins) ?? 'mycat');
      }
    }
    next.companion = compObj;
  }

  return next;
}

// ── 赏金、连胜、换签与时段/冷却规则 ──────────────────────────────────

export function rerollCost(usedCount: number): number {
  if (usedCount <= 0) return 0;
  return CONFIG.rerollBaseCost * Math.pow(2, usedCount - 1);
}

export function calcTaskReward(ratePerMin: number, minutes: number): number {
  const rate = Number.isFinite(ratePerMin) && ratePerMin > 0 ? ratePerMin : 0;
  const mins = Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
  const effectiveMins = mins > 0 ? mins : 1;
  return round2(rate * effectiveMins);
}

/** 连胜赏金倍率：每满 5 连胜线性 +5%，100 连胜封顶 2.0 倍 */
export function calcStreakMultiplier(streak: number): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(streak) ? streak : 0));
  const steps = Math.min(20, Math.floor(safe / 5));
  return Math.round((1 + steps * 0.05) * 100) / 100;
}

/** 计算含连胜加成的实际赏金（有加成时四舍五入） */
export function calcTaskRewardWithStreak(
  ratePerMin: number,
  minutes: number,
  streak: number
): number {
  const base = calcTaskReward(ratePerMin, minutes);
  const mult = calcStreakMultiplier(streak);
  if (mult <= 1) return base;
  return Math.round(base * mult);
}

export function normalizeTimeStr(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const m = raw.trim().match(/^(\d{1,2}):(\d{1,2})$/);
  if (!m) return fallback;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return fallback;
  }
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function normalizeWeekdays(raw: unknown, fallback: number[] = ALL_WEEKDAYS): number[] {
  if (!Array.isArray(raw)) return [...fallback];
  const valid = new Set<number>();
  for (const item of raw) {
    const n = Number(item);
    if (Number.isInteger(n) && n >= 0 && n <= 6) valid.add(n);
  }
  const ordered = WEEKDAY_OPTIONS.map((w) => w.day).filter((d) => valid.has(d));
  return ordered.length > 0 ? ordered : [...fallback];
}

export function timeRangeLabel(startTime: string, endTime: string): string {
  const start = normalizeTimeStr(startTime, '00:00');
  const end = normalizeTimeStr(endTime, '23:59');
  if (start === end || (start === '00:00' && end === '23:59')) return '全天';
  return `${start}–${end}`;
}

export function normalizeTimeWindows(
  rawWindows: unknown,
  fallbackStart: string,
  fallbackEnd: string
): TimeWindow[] {
  const fb: TimeWindow = {
    startTime: normalizeTimeStr(fallbackStart, '00:00'),
    endTime: normalizeTimeStr(fallbackEnd, '23:59')
  };
  if (!Array.isArray(rawWindows) || rawWindows.length === 0) {
    return [fb];
  }
  const out: TimeWindow[] = [];
  for (const item of rawWindows) {
    if (out.length >= 3) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const st = normalizeTimeStr(obj.startTime, '');
    const et = normalizeTimeStr(obj.endTime, '');
    if (st && et) {
      out.push({ startTime: st, endTime: et });
    }
  }
  return out.length > 0 ? out : [fb];
}

export function getTaskTimeWindows(
  task: Pick<TaskItem, 'startTime' | 'endTime' | 'timeWindows'>
): TimeWindow[] {
  return normalizeTimeWindows(task.timeWindows, task.startTime, task.endTime);
}

export function taskTimeWindowsLabel(
  task: Pick<TaskItem, 'startTime' | 'endTime' | 'timeWindows'>
): string {
  const windows = getTaskTimeWindows(task);
  const labels = windows.map((w) => timeRangeLabel(w.startTime, w.endTime));
  if (labels.includes('全天')) return '全天';
  return labels.join(' / ');
}

export function weekdaysLabel(days: number[]): string {
  const ordered = normalizeWeekdays(days, ALL_WEEKDAYS);
  if (ordered.length === 7) return '每天';
  if (ordered.length === 5 && [1, 2, 3, 4, 5].every((d, i) => ordered[i] === d)) {
    return '工作日';
  }
  if (ordered.length === 2 && ordered[0] === 6 && ordered[1] === 0) {
    return '周末';
  }
  const labels = ordered.map((d) => WEEKDAY_OPTIONS.find((w) => w.day === d)?.label || '');
  return `周${labels.join('')}`;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function isWindowScheduledNow(win: TimeWindow, days: number[], nowMs: number): boolean {
  const start = normalizeTimeStr(win.startTime, '00:00');
  const end = normalizeTimeStr(win.endTime, '23:59');
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  const cn = getCNDate(nowMs);
  const nowMins = cn.getUTCHours() * 60 + cn.getUTCMinutes();
  const todayDay = cn.getUTCDay();

  if (s === e) {
    return days.includes(todayDay);
  }
  if (s < e) {
    const inTime = e === 1439 ? nowMins >= s && nowMins <= e : nowMins >= s && nowMins < e;
    return inTime && days.includes(todayDay);
  }
  // 跨午夜时段（如 22:00–02:00）：下半段归属前一天设置的星期
  if (nowMins >= s) return days.includes(todayDay);
  if (nowMins < e) return days.includes((todayDay + 6) % 7);
  return false;
}

export function isLunchBreakNow(now: Date | number = Date.now()): boolean {
  const cn = getCNDate(toTimestamp(now));
  const nowMins = cn.getUTCHours() * 60 + cn.getUTCMinutes();
  return nowMins >= LUNCH_BREAK_WINDOW.startMinutes && nowMins < LUNCH_BREAK_WINDOW.endMinutes;
}

export function hasActiveWindowOutsideLunch(
  windows: TimeWindow[],
  skipLunchBreak?: boolean
): boolean {
  if (!skipLunchBreak) return windows.length > 0;
  return windows.some((w) => {
    const s = timeToMinutes(normalizeTimeStr(w.startTime, '00:00'));
    const e = timeToMinutes(normalizeTimeStr(w.endTime, '23:59'));
    // 全天（起止相同）或跨午夜一定包含午休外时间
    if (s === e || s > e) return true;
    const endInclusive = e === 1439 ? 1440 : e;
    return s < LUNCH_BREAK_WINDOW.startMinutes || endInclusive > LUNCH_BREAK_WINDOW.endMinutes;
  });
}

export function isTaskScheduledNow(task: TaskItem, now: Date | number = Date.now()): boolean {
  const nowMs = toTimestamp(now);
  if (task.skipLunchBreak && isLunchBreakNow(nowMs)) return false;
  const days = normalizeWeekdays(task.weekdays);
  const windows = getTaskTimeWindows(task);
  return windows.some((w) => isWindowScheduledNow(w, days, nowMs));
}

function formatCompactDecimal(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return String(rounded);
}

export function getTaskMinIntervalMinutes(
  task: Pick<TaskItem, 'minIntervalMinutes' | 'repeatMode'>
): number {
  if (
    typeof task.minIntervalMinutes === 'number' &&
    Number.isFinite(task.minIntervalMinutes) &&
    task.minIntervalMinutes >= 0
  ) {
    return task.minIntervalMinutes;
  }
  return task.repeatMode === 'multi' ? 0 : 1440;
}

export function formatIntervalLabel(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '不限间隔';
  if (minutes > 1440) {
    const days = minutes / 1440;
    if (Math.abs(days * 10 - Math.round(days * 10)) < 0.01) {
      return `${formatCompactDecimal(days)}天`;
    }
    if (minutes % 60 === 0) return `${minutes / 60}小时`;
    return `${formatCompactDecimal(days)}天`;
  }
  if (minutes >= 60) {
    const hours = minutes / 60;
    if (Math.abs(hours * 10 - Math.round(hours * 10)) < 0.01) {
      return `${formatCompactDecimal(hours)}小时`;
    }
  }
  return `${formatCompactDecimal(minutes)}分钟`;
}

export function formatCooldownRemaining(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const totalMin = Math.ceil(ms / 60_000);
  if (totalMin < 60) return `${totalMin}分钟`;
  if (totalMin < 1440) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return m > 0 ? `${h}小时${m}分` : `${h}小时`;
  }
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  return h > 0 ? `${d}天${h}小时` : `${d}天`;
}

export function getTaskCooldownRemainingMs(task: TaskItem, now: Date | number = Date.now()): number {
  const intervalMin = getTaskMinIntervalMinutes(task);
  if (intervalMin <= 0) return 0;
  const nowMs = toTimestamp(now);
  if (typeof task.lastDoneAt === 'number' && Number.isFinite(task.lastDoneAt) && task.lastDoneAt > 0) {
    return Math.max(0, task.lastDoneAt + intervalMin * 60_000 - nowMs);
  }
  if (intervalMin >= 1440 && task.doneDate === todayStr(nowMs)) {
    const cn = getCNDate(nowMs);
    const nextMidnightMs =
      Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate() + 1) - CN_OFFSET_MS;
    return Math.max(1, nextMidnightMs - nowMs);
  }
  return 0;
}

export function isTaskEligible(task: TaskItem, now: Date | number = Date.now()): boolean {
  if (!isTaskScheduledNow(task, now)) return false;
  return getTaskCooldownRemainingMs(task, now) === 0;
}

// 纯随机等权抽取符合当前时段与星期的可派发任务
export function pickNextTask(
  tasks: TaskItem[],
  excludeId = 0,
  now: Date | number = Date.now(),
  rng: () => number = Math.random
): number {
  const pool = tasks.filter((t) => t.id !== excludeId && isTaskEligible(t, now));
  if (!pool.length) return 0;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx].id;
}

// ── 账本、失误归一化与统计汇总 ─────────────────────────────────────

export function nextLedgerId(
  ledger: Pick<LedgerEntry, 'id'>[],
  nowMs: number = Date.now()
): number {
  const maxExisting = ledger.reduce((m, e) => Math.max(m, Number(e.id) || 0), 0);
  return Math.max(nowMs, maxExisting + 1);
}

export function entryDateKey(at: string): string {
  const raw = (at || '').slice(0, 10);
  const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return raw;
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

export function sortLedgerDesc(list: LedgerEntry[]): LedgerEntry[] {
  return [...list].sort((a, b) => {
    const ka = `${entryDateKey(a.at)}${(a.at || '').slice(10)}`;
    const kb = `${entryDateKey(b.at)}${(b.at || '').slice(10)}`;
    if (ka !== kb) return ka < kb ? 1 : -1;
    return b.id - a.id;
  });
}

function parsePositiveIntId(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function normalizeLedgerList(raw: unknown, nowMs: number = Date.now()): LedgerEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((e, idx) => {
      const rawAmount = Number(e.amount);
      const safeAmount = Number.isFinite(rawAmount) ? rawAmount : 0;
      const amount =
        e.type === 'earn'
          ? Math.abs(safeAmount)
          : e.type
            ? -Math.abs(safeAmount)
            : safeAmount;
      const entry: LedgerEntry = {
        id: Number.isFinite(Number(e.id)) ? Number(e.id) : nowMs + idx,
        title: String(e.title ?? ''),
        amount: round2(amount),
        at: String(e.at ?? '')
      };
      const taskId = parsePositiveIntId(e.taskId);
      const mistakeId = parsePositiveIntId(e.mistakeId);
      if (taskId !== undefined) entry.taskId = taskId;
      if (mistakeId !== undefined) entry.mistakeId = mistakeId;
      return entry;
    });
}

export function normalizeMistakeList(raw: unknown): MistakeItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((m, idx) => ({
      id: Number.isFinite(Number(m.id)) ? Number(m.id) : idx + 1,
      title: String(m.title ?? ''),
      cost: round2(Math.abs(Number.isFinite(Number(m.cost)) ? Number(m.cost) : 0)),
      ...(m.system ? { system: true } : {}),
      todayDate: typeof m.todayDate === 'string' ? m.todayDate : undefined,
      todayCount: Number.isFinite(Number(m.todayCount)) ? Number(m.todayCount) : 0,
      totalCount: Number.isFinite(Number(m.totalCount)) ? Number(m.totalCount) : 0
    }));
}

export interface SimpleLedgerSummary {
  income: number;
  outcome: number;
  net: number;
  count: number;
}

export function summarizeLedgerSimple(
  ledger: LedgerEntry[],
  period: 'today' | 'week' | 'month',
  nowMs: number = Date.now()
): SimpleLedgerSummary {
  const startKey = periodStartKeyCN(period, nowMs);
  const items = ledger.filter((e) => entryDateKey(e.at) >= startKey);
  const income = round2(items.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0));
  const outcome = round2(-items.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0));
  return {
    income,
    outcome,
    net: round2(income - outcome),
    count: items.length
  };
}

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

export function resolveRecordLedger(
  rawState: Record<string, unknown>,
  nowMs: number = Date.now()
): LedgerEntry[] {
  const ledger = normalizeLedgerList(rawState.ledger, nowMs);
  if (ledger.length > 0) return ledger;
  if (!Array.isArray(rawState.demerits) || rawState.demerits.length === 0) return ledger;
  const legacyEntries = rawState.demerits
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .map((d) => ({
      id: d.id,
      title: d.title,
      amount: -Math.abs(Number(d.cost) || 0),
      at: d.at
    }));
  return normalizeLedgerList(legacyEntries, nowMs);
}

export type ReportPeriod = 'day' | 'week' | 'month' | 'year' | 'all';

export interface ReportBucket {
  key: string;
  label: string;
  income: number;
  outcome: number;
  net: number;
}

export interface PeriodSummary {
  period: ReportPeriod;
  offset: number;
  label: string;
  prevLabel: string | null;
  income: number;
  incomeCount: number;
  outcome: number;
  net: number;
  prevNet: number | null;
  netDelta: number | null;
  buckets: ReportBucket[];
  entries: LedgerEntry[];
}

function calcLedgerTotals(entries: LedgerEntry[]) {
  const income = round2(entries.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0));
  const outcome = round2(-entries.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0));
  return {
    income,
    incomeCount: entries.filter((e) => e.amount > 0).length,
    outcome,
    net: round2(income - outcome)
  };
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDateKeyUTC(dateKey: string): number | null {
  const m = DATE_KEY_RE.exec(dateKey);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const d = new Date(utcMs);
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return utcMs;
}

function toUTCDateKey(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function dayRangeCN(nowMs: number, offset: number) {
  const cn = getCNDate(nowMs);
  const target = new Date(
    Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate() + offset)
  );
  return { target, dateKey: toUTCDateKey(target) };
}

function weekRangeCN(nowMs: number, offset: number) {
  const cn = getCNDate(nowMs);
  const today = new Date(Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate()));
  const day = today.getUTCDay() === 0 ? 6 : today.getUTCDay() - 1;
  const start = new Date(today);
  start.setUTCDate(today.getUTCDate() - day + offset * 7);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return { start, end, startKey: toUTCDateKey(start), endKey: toUTCDateKey(end) };
}

function monthRangeCN(nowMs: number, offset: number) {
  const cn = getCNDate(nowMs);
  const target = new Date(Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth() + offset, 1));
  const y = target.getUTCFullYear();
  const m = target.getUTCMonth();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return {
    y,
    m,
    lastDay,
    startKey: `${y}-${pad2(m + 1)}-01`,
    endKey: `${y}-${pad2(m + 1)}-${pad2(lastDay)}`
  };
}

export function summarize(
  ledger: LedgerEntry[],
  period: ReportPeriod = 'month',
  offset = 0,
  nowMs: number = Date.now()
): PeriodSummary {
  const safeOffset = Math.min(0, Math.trunc(offset));
  const cnNow = getCNDate(nowMs);
  const indexed = ledger.map((entry) => ({ entry, dk: entryDateKey(entry.at) }));

  if (period === 'all') {
    const entries = sortLedgerDesc(ledger);
    const totals = calcLedgerTotals(entries);
    const monthMap = new Map<string, { income: number; outcome: number }>();
    for (const item of indexed) {
      const ym = item.dk.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) continue;
      const cur = monthMap.get(ym) || { income: 0, outcome: 0 };
      if (item.entry.amount > 0) cur.income += item.entry.amount;
      else cur.outcome += -item.entry.amount;
      monthMap.set(ym, cur);
    }
    const keys = Array.from(monthMap.keys()).sort().slice(-12);
    const buckets: ReportBucket[] = keys.map((ym) => {
      const v = monthMap.get(ym)!;
      const inc = round2(v.income);
      const out = round2(v.outcome);
      return {
        key: ym,
        label: `${Number(ym.slice(5))}月`,
        income: inc,
        outcome: out,
        net: round2(inc - out)
      };
    });
    return {
      period,
      offset: 0,
      label: '全部记录',
      prevLabel: null,
      ...totals,
      prevNet: null,
      netDelta: null,
      buckets,
      entries
    };
  }

  let startKey = '';
  let endKey = '';
  let prevStartKey = '';
  let prevEndKey = '';
  let label = '';
  let prevLabel = '';
  const buckets: ReportBucket[] = [];

  if (period === 'day') {
    const cur = dayRangeCN(nowMs, safeOffset);
    const prev = dayRangeCN(nowMs, safeOffset - 1);
    startKey = cur.dateKey;
    endKey = cur.dateKey;
    prevStartKey = prev.dateKey;
    prevEndKey = prev.dateKey;
    const yrPrefix =
      cur.target.getUTCFullYear() !== cnNow.getUTCFullYear() ? `${cur.target.getUTCFullYear()}.` : '';
    const dayStr = `${yrPrefix}${cur.target.getUTCMonth() + 1}.${pad2(cur.target.getUTCDate())}`;
    label = safeOffset === 0 ? `今日 · ${dayStr}` : safeOffset === -1 ? `昨日 · ${dayStr}` : dayStr;
    prevLabel = safeOffset === 0 ? '较昨日' : '较前日';

    const dayEntries = indexed.filter((x) => x.dk === cur.dateKey).map((x) => x.entry);
    const hourly: LedgerEntry[][] = Array.from({ length: 24 }, () => []);
    for (const entry of dayEntries) {
      const m = (entry.at || '').match(/\s(\d{1,2}):\d{2}/);
      if (!m) continue;
      const h = Number(m[1]);
      if (Number.isInteger(h) && h >= 0 && h <= 23) {
        hourly[h].push(entry);
      }
    }
    for (let h = 0; h < 24; h++) {
      const t = calcLedgerTotals(hourly[h]);
      buckets.push({
        key: `${cur.dateKey} ${pad2(h)}`,
        label: `${h}时`,
        income: t.income,
        outcome: t.outcome,
        net: t.net
      });
    }
  } else if (period === 'week') {
    const cur = weekRangeCN(nowMs, safeOffset);
    const prev = weekRangeCN(nowMs, safeOffset - 1);
    startKey = cur.startKey;
    endKey = cur.endKey;
    prevStartKey = prev.startKey;
    prevEndKey = prev.endKey;
    const yrPrefix =
      cur.start.getUTCFullYear() !== cnNow.getUTCFullYear() ? `${cur.start.getUTCFullYear()}.` : '';
    const rangeStr = `${yrPrefix}${cur.start.getUTCMonth() + 1}.${pad2(cur.start.getUTCDate())}–${cur.end.getUTCMonth() + 1}.${pad2(cur.end.getUTCDate())}`;
    label = safeOffset === 0 ? `本周 · ${rangeStr}` : safeOffset === -1 ? `上周 · ${rangeStr}` : rangeStr;
    prevLabel = '较上周';

    const weekDays = ['一', '二', '三', '四', '五', '六', '日'];
    for (let i = 0; i < 7; i++) {
      const d = new Date(cur.start);
      d.setUTCDate(cur.start.getUTCDate() + i);
      const dk = toUTCDateKey(d);
      const dayItems = indexed.filter((x) => x.dk === dk).map((x) => x.entry);
      const t = calcLedgerTotals(dayItems);
      buckets.push({ key: dk, label: weekDays[i], income: t.income, outcome: t.outcome, net: t.net });
    }
  } else if (period === 'month') {
    const cur = monthRangeCN(nowMs, safeOffset);
    const prev = monthRangeCN(nowMs, safeOffset - 1);
    startKey = cur.startKey;
    endKey = cur.endKey;
    prevStartKey = prev.startKey;
    prevEndKey = prev.endKey;
    label = `${cur.y}年${cur.m + 1}月`;
    prevLabel = '较上月';

    for (let day = 1; day <= cur.lastDay; day++) {
      const dk = `${cur.y}-${pad2(cur.m + 1)}-${pad2(day)}`;
      const dayItems = indexed.filter((x) => x.dk === dk).map((x) => x.entry);
      const t = calcLedgerTotals(dayItems);
      buckets.push({ key: dk, label: String(day), income: t.income, outcome: t.outcome, net: t.net });
    }
  } else {
    const y = cnNow.getUTCFullYear() + safeOffset;
    startKey = `${y}-01-01`;
    endKey = `${y}-12-31`;
    prevStartKey = `${y - 1}-01-01`;
    prevEndKey = `${y - 1}-12-31`;
    label = `${y}年`;
    prevLabel = '较上年';

    for (let m = 1; m <= 12; m++) {
      const ym = `${y}-${pad2(m)}`;
      const mItems = indexed.filter((x) => x.dk.slice(0, 7) === ym).map((x) => x.entry);
      const t = calcLedgerTotals(mItems);
      buckets.push({ key: ym, label: `${m}月`, income: t.income, outcome: t.outcome, net: t.net });
    }
  }

  const entries = sortLedgerDesc(
    indexed.filter((x) => x.dk >= startKey && x.dk <= endKey).map((x) => x.entry)
  );
  const totals = calcLedgerTotals(entries);
  const prevEntries = indexed
    .filter((x) => x.dk >= prevStartKey && x.dk <= prevEndKey)
    .map((x) => x.entry);
  const prevTotals = calcLedgerTotals(prevEntries);

  return {
    period,
    offset: safeOffset,
    label,
    prevLabel,
    ...totals,
    prevNet: prevTotals.net,
    netDelta: round2(totals.net - prevTotals.net),
    buckets,
    entries
  };
}

export interface LedgerGroupSummary {
  key: string;
  title: string;
  count: number;
  total: number;
  taskId?: number;
  mistakeId?: number;
}

export function resolveLedgerEntryTitle(
  entry: LedgerEntry,
  tasks: Pick<TaskItem, 'id' | 'title'>[],
  mistakes: Pick<MistakeItem, 'id' | 'title'>[]
): string {
  if (entry.taskId !== undefined) {
    const task = tasks.find((t) => t.id === entry.taskId);
    if (task) return task.title;
  }
  if (entry.mistakeId !== undefined) {
    const mistake = mistakes.find((m) => m.id === entry.mistakeId);
    if (mistake) return mistake.title;
  }
  return entry.title || (entry.amount > 0 ? '加钱' : '扣钱');
}

export function groupLedgerEntries(
  entries: LedgerEntry[],
  tasks: Pick<TaskItem, 'id' | 'title'>[],
  mistakes: Pick<MistakeItem, 'id' | 'title'>[]
): LedgerGroupSummary[] {
  const uniqueTaskByTitle = buildUniqueTitleIdMap(tasks);
  const uniqueMistakeByTitle = buildUniqueTitleIdMap(mistakes);
  const map = new Map<string, LedgerGroupSummary>();
  for (const e of entries) {
    const resolvedTitle = resolveLedgerEntryTitle(e, tasks, mistakes);
    const trimmedTitle = e.title.trim();
    const effectiveTaskId =
      e.taskId !== undefined
        ? e.taskId
        : e.mistakeId === undefined && e.amount > 0 && trimmedTitle
          ? uniqueTaskByTitle.get(trimmedTitle)
          : undefined;
    const effectiveMistakeId =
      e.mistakeId !== undefined
        ? e.mistakeId
        : e.taskId === undefined && e.amount < 0 && trimmedTitle
          ? uniqueMistakeByTitle.get(trimmedTitle)
          : undefined;
    const key =
      effectiveTaskId !== undefined
        ? `task:${effectiveTaskId}`
        : effectiveMistakeId !== undefined
          ? `mistake:${effectiveMistakeId}`
          : `title:${resolvedTitle.trim() || (e.amount > 0 ? '加钱' : '扣钱')}`;
    const prev = map.get(key);
    if (prev) {
      prev.count += 1;
      prev.total = round2(prev.total + e.amount);
    } else {
      const group: LedgerGroupSummary = {
        key,
        title: resolvedTitle,
        count: 1,
        total: round2(e.amount)
      };
      if (effectiveTaskId !== undefined) group.taskId = effectiveTaskId;
      if (effectiveMistakeId !== undefined) group.mistakeId = effectiveMistakeId;
      map.set(key, group);
    }
  }
  return Array.from(map.values()).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
}

export interface MistakeDerivedStats {
  todayCount: number;
  todayCost: number;
  totalCount: number;
  totalCost: number;
}

export interface MistakeLedgerStatsSummary {
  byId: Map<number, MistakeDerivedStats>;
  todayHits: number;
  todayCost: number;
}

export function deriveMistakeLedgerStats(
  mistakes: Pick<MistakeItem, 'id' | 'title'>[],
  ledger: LedgerEntry[],
  nowMs: number = Date.now()
): MistakeLedgerStatsSummary {
  const todayKey = dateKeyCN(nowMs);
  const byId = new Map<number, MistakeDerivedStats>();
  const validIds = new Set<number>();
  const uniqueByTitle = buildUniqueTitleIdMap(mistakes);
  for (const m of mistakes) {
    validIds.add(m.id);
    byId.set(m.id, { todayCount: 0, todayCost: 0, totalCount: 0, totalCost: 0 });
  }

  let todayHits = 0;
  let todayCost = 0;
  for (const e of ledger) {
    let matchedId: number | undefined;
    if (e.amount >= 0) continue;
    if (e.mistakeId !== undefined && validIds.has(e.mistakeId)) {
      matchedId = e.mistakeId;
    } else if (e.mistakeId === undefined && e.taskId === undefined) {
      const key = e.title.trim();
      if (key) matchedId = uniqueByTitle.get(key);
    }
    if (matchedId === undefined) continue;

    const stats = byId.get(matchedId)!;
    const cost = Math.abs(e.amount);
    stats.totalCount += 1;
    stats.totalCost = round2(stats.totalCost + cost);
    if (entryDateKey(e.at) === todayKey) {
      stats.todayCount += 1;
      stats.todayCost = round2(stats.todayCost + cost);
      todayHits += 1;
      todayCost = round2(todayCost + cost);
    }
  }

  return { byId, todayHits, todayCost };
}

export interface TaskDerivedStats {
  todayCount: number;
  totalCount: number;
}

export function deriveTaskLedgerStats(
  tasks: Pick<TaskItem, 'id' | 'title'>[],
  ledger: LedgerEntry[],
  nowMs: number = Date.now()
): Map<number, TaskDerivedStats> {
  const todayKey = dateKeyCN(nowMs);
  const byId = new Map<number, TaskDerivedStats>();
  const validIds = new Set<number>();
  const uniqueByTitle = buildUniqueTitleIdMap(tasks);
  for (const t of tasks) {
    validIds.add(t.id);
    byId.set(t.id, { todayCount: 0, totalCount: 0 });
  }

  for (const e of ledger) {
    let matchedId: number | undefined;
    if (e.amount < 0) continue;
    if (e.taskId !== undefined && validIds.has(e.taskId)) {
      matchedId = e.taskId;
    } else if (e.taskId === undefined && e.mistakeId === undefined && e.amount > 0) {
      const key = e.title.trim();
      if (key) matchedId = uniqueByTitle.get(key);
    }
    if (matchedId === undefined) continue;

    const stats = byId.get(matchedId)!;
    stats.totalCount += 1;
    if (entryDateKey(e.at) === todayKey) {
      stats.todayCount += 1;
    }
  }

  return byId;
}

// ── 默认状态与完整归一化 ──────────────────────────────────────────

const LEGACY_SLOT_BOUNDS: Record<string, [number, number]> = {
  morning: [360, 720],
  day: [720, 1290],
  evening: [1290, 1380]
};

function minsToHHMM(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function legacySlotsToTime(rawSlots: unknown, legacySlot?: unknown): { startTime: string; endTime: string } {
  const list = Array.isArray(rawSlots)
    ? rawSlots.map((s) => String(s))
    : typeof legacySlot === 'string'
      ? [legacySlot]
      : [];
  let minStart = Infinity;
  let maxEnd = -Infinity;
  for (const s of list) {
    const b = LEGACY_SLOT_BOUNDS[s];
    if (!b) continue;
    if (b[0] < minStart) minStart = b[0];
    if (b[1] > maxEnd) maxEnd = b[1];
  }
  if (!Number.isFinite(minStart) || !Number.isFinite(maxEnd)) {
    return { startTime: '06:00', endTime: '23:00' };
  }
  return { startTime: minsToHHMM(minStart), endTime: minsToHHMM(maxEnd) };
}

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv)(?:[?#].*)?$/i;
const IMAGE_EXT_RE = /\.(gif|webp|png|jpe?g|svg|avif|bmp)(?:[?#].*)?$/i;

export function inferTaskMediaKind(url: string): TaskMediaKind {
  const trimmed = url.trim();
  if (!trimmed) return 'link';
  if (trimmed.startsWith('data:video/') || VIDEO_EXT_RE.test(trimmed)) return 'video';
  if (trimmed.startsWith('data:image/') || IMAGE_EXT_RE.test(trimmed)) return 'image';
  return 'link';
}

export function normalizeTaskMedia(raw: unknown): TaskMedia | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const url = typeof obj.url === 'string' ? obj.url.trim() : '';
  if (!url || url.length > 2048) return undefined;
  if (
    !url.startsWith('/') &&
    !url.startsWith('https://') &&
    !url.startsWith('http://') &&
    !url.startsWith('data:image/')
  ) {
    return undefined;
  }
  const rawKind = obj.kind;
  const kind: TaskMediaKind =
    rawKind === 'image' || rawKind === 'video' || rawKind === 'link'
      ? rawKind
      : inferTaskMediaKind(url);
  return { url, kind };
}

const DEFAULT_DEMO_MATCHERS: Array<[string, string]> = [
  ['臀桥', '/task-demos/glute-bridge.webp'],
  ['站桩', '/task-demos/zhan-zhuang.webp'],
  ['踮脚', '/task-demos/heel-raise.webp'],
  ['提踵', '/task-demos/heel-raise.webp'],
  ['甩手', '/task-demos/arm-swing.webp'],
  ['静蹲', '/task-demos/wall-sit.webp'],
  ['深蹲', '/task-demos/squat.webp'],
  ['俯卧撑', '/task-demos/pushup.webp'],
  ['开合跳', '/task-demos/jumping-jack.webp']
];

export function inferDefaultTaskMediaByTitle(title: string): TaskMedia | undefined {
  const clean = title.trim();
  if (!clean) return undefined;
  for (const [kw, url] of DEFAULT_DEMO_MATCHERS) {
    if (clean.includes(kw)) {
      return { url, kind: 'image' };
    }
  }
  return undefined;
}

function normalizeTask(rawTask: unknown, legacyHolidayDays: number[]): TaskItem {
  const t = (rawTask && typeof rawTask === 'object' ? rawTask : {}) as Record<string, unknown>;
  const rawMin = Number(t.minutes);
  const minutes = Number.isFinite(rawMin) ? Math.max(0, Math.min(300, Math.trunc(rawMin))) : 15;
  const legacyCoins =
    Number.isFinite(Number(t.coins)) && Number(t.coins) > 0 ? Number(t.coins) : 20;
  const rawRate = Number(t.ratePerMin);
  const ratePerMin =
    Number.isFinite(rawRate) && rawRate > 0
      ? round2(rawRate)
      : minutes > 0
        ? round2(Math.max(0.01, legacyCoins / minutes))
        : round2(legacyCoins);
  const coins = calcTaskReward(ratePerMin, minutes);

  const fallbackWindow = legacySlotsToTime(t.slots, t.slot);
  const baseStart = normalizeTimeStr(t.startTime, fallbackWindow.startTime);
  const baseEnd = normalizeTimeStr(t.endTime, fallbackWindow.endTime);
  const timeWindows = normalizeTimeWindows(t.timeWindows, baseStart, baseEnd);
  const startTime = timeWindows[0].startTime;
  const endTime = timeWindows[0].endTime;

  const hasWeekdays = Array.isArray(t.weekdays) && t.weekdays.length > 0;
  const weekdays = hasWeekdays
    ? normalizeWeekdays(t.weekdays, ALL_WEEKDAYS)
    : t.holidayOnly
      ? [...legacyHolidayDays]
      : [...ALL_WEEKDAYS];

  const rawInterval = Number(t.minIntervalMinutes);
  const minIntervalMinutes =
    t.minIntervalMinutes !== undefined && Number.isFinite(rawInterval) && rawInterval >= 0
      ? Math.round(Math.min(525600, rawInterval) * 10) / 10
      : t.repeatMode === 'multi'
        ? 0
        : 1440;
  const repeatMode: RepeatMode = minIntervalMinutes < 1440 ? 'multi' : 'once';

  const normalized: TaskItem = {
    id: Number.isFinite(Number(t.id)) ? Number(t.id) : 1,
    title: typeof t.title === 'string' && t.title.trim() ? t.title : '未命名指令',
    desc: typeof t.desc === 'string' ? t.desc : '',
    minutes,
    ratePerMin,
    coins,
    startTime,
    endTime,
    timeWindows,
    weekdays,
    repeatMode,
    minIntervalMinutes,
    skipLunchBreak: Boolean(t.skipLunchBreak),
    completedCount: Number.isFinite(Number(t.completedCount)) ? Number(t.completedCount) : 0
  };
  const rawLastDoneAt = Number(t.lastDoneAt);
  if (Number.isFinite(rawLastDoneAt) && rawLastDoneAt > 0) {
    normalized.lastDoneAt = rawLastDoneAt;
  }
  if (typeof t.sourcePublicId === 'string' && t.sourcePublicId.trim()) {
    normalized.sourcePublicId = t.sourcePublicId.trim();
    if (typeof t.sourceOwnerName === 'string' && t.sourceOwnerName.trim()) {
      normalized.sourceOwnerName = t.sourceOwnerName.trim();
    }
  } else if (t.isPublic === true) {
    normalized.isPublic = true;
    if (typeof t.publicId === 'string' && t.publicId.trim()) {
      normalized.publicId = t.publicId.trim();
    }
  }
  const mediaCleared = t.mediaCleared === true;
  const explicitMedia = normalizeTaskMedia(t.media);
  if (explicitMedia) {
    normalized.media = explicitMedia;
  } else if (mediaCleared) {
    normalized.mediaCleared = true;
  } else {
    const inferred = inferDefaultTaskMediaByTitle(normalized.title);
    if (inferred) normalized.media = inferred;
  }
  if (typeof t.doneDate === 'string' && t.doneDate) normalized.doneDate = t.doneDate;
  if (typeof t.todayDate === 'string' && t.todayDate) normalized.todayDate = t.todayDate;
  if (Number.isFinite(Number(t.todayCount))) normalized.todayCount = Number(t.todayCount);
  return normalized;
}

export function createDefaultState(clock: DomainClock = {}): HostState {
  const nowMs = clock.nowMs ?? Date.now();
  const rng = clock.rng ?? Math.random;
  const tasks = DEFAULT_TASKS.map((t) => ({ ...t, weekdays: [...t.weekdays] }));
  return {
    name: '宿主',
    themeMode: 'dark',
    style: 'qianzhuang',
    sound: true,
    soundTheme: 'jade',
    coins: 0,
    completed: 0,
    streak: 0,
    directiveSeq: 1,
    currentTaskId: pickNextTask(tasks, 0, nowMs, rng),
    manualTaskId: null,
    deferredTaskIds: [],
    poolVer: CONFIG.poolVer,
    rerollDate: todayStr(nowMs),
    rerollCount: 0,
    rerollLockedId: null,
    tasks,
    demerits: [],
    mistakes: ensureSystemMistakes(DEFAULT_MISTAKES.map((m) => ({ ...m }))),
    mistakesTouched: false,
    ledger: [],
    timer: null,
    companion: createDefaultCompanion(),
    booted: false,
    bootDate: '',
    lastActivityCheckDate: dateKeyCN(nowMs)
  };
}

export function normalizeHostState(raw: unknown, clock: DomainClock = {}): HostState {
  const nowMs = clock.nowMs ?? Date.now();
  const base = createDefaultState(clock);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const rawV2 = raw as Record<string, unknown>;
  const legacyHolidayDays = normalizeWeekdays(rawV2.holidayDays, [6, 0]);
  const rawMistakes = Array.isArray(rawV2.mistakes) ? normalizeMistakeList(rawV2.mistakes) : null;
  const mistakesTouched = Boolean(rawV2.mistakesTouched);
  const resolvedMistakes =
    rawMistakes && (rawMistakes.length > 0 || mistakesTouched)
      ? rawMistakes
      : DEFAULT_MISTAKES.map((m) => ({ ...m }));
  const mistakes = ensureSystemMistakes(resolvedMistakes);
  const lastActivityCheckDate =
    typeof rawV2.lastActivityCheckDate === 'string' &&
    parseDateKeyUTC(rawV2.lastActivityCheckDate) !== null
      ? rawV2.lastActivityCheckDate
      : undefined;

  const rawTasks = Array.isArray(rawV2.tasks) && rawV2.tasks.length > 0 ? rawV2.tasks : base.tasks;
  const normalizedTasks = rawTasks.map((t) => normalizeTask(t, legacyHolidayDays));
  const safeCoins = Number.isFinite(Number(rawV2.coins)) ? round2(Number(rawV2.coins)) : 0;

  const merged: HostState = {
    ...base,
    ...(rawV2 as Partial<HostState>),
    themeMode: normalizeThemeMode(rawV2.themeMode, rawV2.style),
    style: resolveAllowedStyle(normalizeStyleTheme(rawV2.style), safeCoins).style,
    soundTheme: normalizeSoundTheme(rawV2.soundTheme),
    coins: safeCoins,
    currentTaskId:
      rawV2.currentTaskId !== null &&
      rawV2.currentTaskId !== undefined &&
      Number.isInteger(Number(rawV2.currentTaskId)) &&
      Number(rawV2.currentTaskId) >= 0
        ? Number(rawV2.currentTaskId)
        : base.currentTaskId,
    tasks: normalizedTasks,
    demerits: Array.isArray(rawV2.demerits) ? (rawV2.demerits as DemeritItem[]) : [],
    mistakes,
    mistakesTouched,
    companion: normalizeCompanionState(rawV2.companion, safeCoins),
    bootDate: typeof rawV2.bootDate === 'string' ? rawV2.bootDate : '',
    lastActivityCheckDate,
    deferredTaskIds: [],
    ledger: normalizeLedgerList(rawV2.ledger, nowMs)
  };

  const legacyObj = merged as unknown as Record<string, unknown>;
  delete legacyObj.holidayDays;
  delete legacyObj.lastWindow;
  delete legacyObj.pending;

  const storedVer = Number(rawV2.poolVer ?? 1);
  if (storedVer < 5) {
    const custom = merged.tasks.filter((t) => t.id >= 100);
    merged.tasks = [...DEFAULT_TASKS.map((d) => ({ ...d, weekdays: [...d.weekdays] })), ...custom];
    merged.currentTaskId = 0;
    merged.deferredTaskIds = [];
    merged.poolVer = CONFIG.poolVer;
  } else {
    merged.poolVer = CONFIG.poolVer;
  }

  const taskIds = new Set(merged.tasks.map((t) => t.id));
  if (merged.currentTaskId !== 0 && !taskIds.has(merged.currentTaskId)) {
    merged.currentTaskId = 0;
  }

  const rawDeferred = Array.isArray(rawV2.deferredTaskIds)
    ? rawV2.deferredTaskIds
    : rawV2.pending && typeof rawV2.pending === 'object'
      ? Object.values(rawV2.pending as Record<string, unknown>)
      : [];
  const seenDeferred = new Set<number>();
  const deferredTaskIds: number[] = [];
  if (storedVer >= 5) {
    for (const item of rawDeferred) {
      const id = Number(item);
      if (
        item !== null &&
        item !== undefined &&
        Number.isInteger(id) &&
        taskIds.has(id) &&
        id !== merged.currentTaskId &&
        !seenDeferred.has(id)
      ) {
        seenDeferred.add(id);
        deferredTaskIds.push(id);
      }
    }
  }
  merged.deferredTaskIds = deferredTaskIds;
  const rawManualId = Number(rawV2.manualTaskId);
  merged.manualTaskId =
    storedVer >= 5 &&
    Number.isInteger(rawManualId) &&
    rawManualId > 0 &&
    rawManualId === merged.currentTaskId &&
    taskIds.has(rawManualId)
      ? rawManualId
      : null;

  const rawTimer = rawV2.timer as Partial<TimerState> | null | undefined;
  const normalizedPrepEndsAt =
    rawTimer &&
    rawTimer.prepEndsAt !== null &&
    rawTimer.prepEndsAt !== undefined &&
    Number.isFinite(Number(rawTimer.prepEndsAt))
      ? Number(rawTimer.prepEndsAt)
      : undefined;
  merged.timer =
    rawTimer &&
    Number.isFinite(Number(rawTimer.taskId)) &&
    Number.isFinite(Number(rawTimer.totalSec)) &&
    Number.isFinite(Number(rawTimer.remaining))
      ? {
          taskId: Number(rawTimer.taskId),
          totalSec: Number(rawTimer.totalSec),
          remaining: Math.max(0, Number(rawTimer.remaining)),
          endsAt:
            rawTimer.endsAt !== null &&
            rawTimer.endsAt !== undefined &&
            Number.isFinite(Number(rawTimer.endsAt))
              ? Number(rawTimer.endsAt)
              : null,
          ...(normalizedPrepEndsAt !== undefined ? { prepEndsAt: normalizedPrepEndsAt } : {})
        }
      : null;

  merged.rerollLockedId =
    rawV2.rerollLockedId !== null &&
    rawV2.rerollLockedId !== undefined &&
    Number.isFinite(Number(rawV2.rerollLockedId))
      ? Number(rawV2.rerollLockedId)
      : null;

  const today = todayStr(nowMs);
  if (merged.rerollDate !== today) {
    merged.rerollDate = today;
    merged.rerollCount = 0;
    merged.rerollLockedId = null;
  }

  return enforceEligibility(backfillLedgerLinks(backfillLedger(merged))).state;
}

function buildUniqueTitleIdMap(items: { id: number; title: string }[]): Map<string, number> {
  const counts = new Map<string, number>();
  const ids = new Map<string, number>();
  for (const item of items) {
    const key = item.title.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
    ids.set(key, item.id);
  }
  const unique = new Map<string, number>();
  for (const [key, count] of counts.entries()) {
    if (count === 1) {
      const id = ids.get(key);
      if (id !== undefined) unique.set(key, id);
    }
  }
  return unique;
}

function backfillLedgerLinks(state: HostState): HostState {
  if (!state.ledger.length) return state;
  const uniqueTaskByTitle = buildUniqueTitleIdMap(state.tasks);
  const uniqueMistakeByTitle = buildUniqueTitleIdMap(state.mistakes);
  let changed = false;
  const nextLedger = state.ledger.map((entry) => {
    if (entry.taskId !== undefined || entry.mistakeId !== undefined) return entry;
    const key = entry.title.trim();
    if (!key) return entry;
    if (entry.amount > 0) {
      const matchedTaskId = uniqueTaskByTitle.get(key);
      if (matchedTaskId !== undefined) {
        changed = true;
        return { ...entry, taskId: matchedTaskId };
      }
    } else if (entry.amount < 0) {
      const matchedMistakeId = uniqueMistakeByTitle.get(key);
      if (matchedMistakeId !== undefined) {
        changed = true;
        return { ...entry, mistakeId: matchedMistakeId };
      }
    }
    return entry;
  });
  return changed ? { ...state, ledger: nextLedger } : state;
}

// ── 纯状态跃迁函数（所有涉及余额变动的跃迁均自动执行资格兜底） ──────

export function ensureCurrentDirective(
  state: HostState,
  opts: DomainClock & { holdEmpty?: boolean } = {}
): HostState {
  if (state.currentTaskId === 0 && opts.holdEmpty) return state;
  const nowMs = opts.nowMs ?? Date.now();
  const rng = opts.rng ?? Math.random;
  const cur = state.tasks.find((t) => t.id === state.currentTaskId) || null;

  const hasActiveTimer = !!(cur && state.timer && state.timer.taskId === cur.id);
  const isManualPinned = !!(cur && state.manualTaskId === cur.id);
  if (cur && (isTaskEligible(cur, nowMs) || hasActiveTimer || isManualPinned)) return state;

  const taskIds = new Set(state.tasks.map((t) => t.id));
  const deferred = state.deferredTaskIds.filter((id) => taskIds.has(id));
  if (cur && getTaskCooldownRemainingMs(cur, nowMs) === 0 && !deferred.includes(cur.id)) {
    deferred.push(cur.id);
  }

  const restoredId =
    deferred.find((id) => {
      const candidate = state.tasks.find((t) => t.id === id);
      return !!candidate && isTaskEligible(candidate, nowMs);
    }) ?? 0;

  const nextDeferred = restoredId ? deferred.filter((id) => id !== restoredId) : deferred;
  const nextId = restoredId || pickNextTask(state.tasks, 0, nowMs, rng);

  const deferredSame =
    nextDeferred.length === state.deferredTaskIds.length &&
    nextDeferred.every((id, idx) => id === state.deferredTaskIds[idx]);
  if (nextId === state.currentTaskId && deferredSame) return state;

  return {
    ...state,
    deferredTaskIds: nextDeferred,
    currentTaskId: nextId,
    manualTaskId: nextId !== state.currentTaskId ? null : (state.manualTaskId ?? null),
    timer: nextId !== state.currentTaskId ? null : state.timer,
    directiveSeq: nextId && nextId !== state.currentTaskId ? state.directiveSeq + 1 : state.directiveSeq
  };
}

export function completeCurrentDirective(
  state: HostState,
  clock: DomainClock = {}
): {
  state: HostState;
  completedTask: TaskItem;
  reward: number;
  entry: LedgerEntry;
  eligibility: EligibilityChanges;
} | null {
  const currentTask = state.tasks.find((t) => t.id === state.currentTaskId);
  if (!currentTask) return null;

  const nowMs = clock.nowMs ?? Date.now();
  const today = todayStr(nowMs);
  const at = nowStamp(nowMs);
  const reward = calcTaskRewardWithStreak(currentTask.ratePerMin, currentTask.minutes, state.streak);
  const entry: LedgerEntry = {
    id: nextLedgerId(state.ledger, nowMs),
    title: currentTask.title,
    amount: reward,
    at,
    taskId: currentTask.id
  };

  const nextRaw: HostState = {
    ...state,
    coins: round2(state.coins + reward),
    completed: state.completed + 1,
    streak: state.streak + 1,
    currentTaskId: 0,
    manualTaskId: null,
    timer: null,
    deferredTaskIds: state.deferredTaskIds.filter((id) => id !== currentTask.id),
    ledger: [...state.ledger, entry],
    tasks: state.tasks.map((t) =>
      t.id === currentTask.id
        ? {
            ...t,
            completedCount: (t.completedCount || 0) + 1,
            lastDoneAt: nowMs,
            doneDate: today,
            todayDate: today,
            todayCount: (t.todayDate === today ? t.todayCount || 0 : 0) + 1
          }
        : t
    )
  };
  const checked = enforceEligibility(nextRaw);
  return {
    state: checked.state,
    completedTask: { ...currentTask, coins: reward },
    reward,
    entry,
    eligibility: checked.eligibility
  };
}

export function confirmNextDirective(state: HostState, clock: DomainClock = {}): HostState {
  const nowMs = clock.nowMs ?? Date.now();
  const rng = clock.rng ?? Math.random;
  const restoredId =
    state.deferredTaskIds.find((id) => {
      const candidate = state.tasks.find((t) => t.id === id);
      return !!candidate && isTaskEligible(candidate, nowMs);
    }) ?? 0;
  const deferredTaskIds = restoredId
    ? state.deferredTaskIds.filter((id) => id !== restoredId)
    : state.deferredTaskIds;
  const nextId = restoredId || pickNextTask(state.tasks, 0, nowMs, rng);
  return {
    ...state,
    deferredTaskIds,
    currentTaskId: nextId,
    manualTaskId: null,
    timer: null,
    directiveSeq: nextId ? state.directiveSeq + 1 : state.directiveSeq
  };
}

export function rerollDirective(
  state: HostState,
  clock: DomainClock = {}
):
  | { ok: true; state: HostState; cost: number; eligibility: EligibilityChanges }
  | { ok: false; reason: 'limit_reached' | 'no_candidate' } {
  const nowMs = clock.nowMs ?? Date.now();
  const rng = clock.rng ?? Math.random;
  const today = todayStr(nowMs);
  const used = state.rerollDate === today ? state.rerollCount : 0;
  if (used >= CONFIG.rerollMax) {
    return { ok: false, reason: 'limit_reached' };
  }
  const nextId = pickNextTask(state.tasks, state.currentTaskId, nowMs, rng);
  if (!nextId) {
    return { ok: false, reason: 'no_candidate' };
  }
  const cost = rerollCost(used);
  const nextLedger =
    cost > 0
      ? [
          ...state.ledger,
          {
            id: nextLedgerId(state.ledger, nowMs),
            title: '换一条指令',
            amount: -cost,
            at: nowStamp(nowMs)
          }
        ]
      : state.ledger;

  const nextRaw: HostState = {
    ...state,
    coins: round2(state.coins - cost),
    deferredTaskIds: state.deferredTaskIds.filter((tid) => tid !== nextId),
    currentTaskId: nextId,
    manualTaskId: null,
    directiveSeq: state.directiveSeq + 1,
    timer: null,
    rerollDate: today,
    rerollCount: used + 1,
    rerollLockedId: null,
    ledger: nextLedger
  };
  const checked = enforceEligibility(nextRaw);
  return { ok: true, state: checked.state, cost, eligibility: checked.eligibility };
}

export function jumpQueueTask(
  state: HostState,
  targetTaskId: number,
  clock: DomainClock = {}
): HostState {
  const target = state.tasks.find((t) => t.id === targetTaskId);
  if (!target || target.id === state.currentTaskId) return state;

  const nowMs = clock.nowMs ?? Date.now();
  const isSwitchingToDeferred = state.deferredTaskIds.includes(targetTaskId);
  const wasManualJump = Boolean(state.manualTaskId && state.manualTaskId === state.currentTaskId);

  const nextDeferred = state.deferredTaskIds.filter((id) => id !== targetTaskId);
  if (state.currentTaskId > 0 && !wasManualJump && !nextDeferred.includes(state.currentTaskId)) {
    nextDeferred.unshift(state.currentTaskId);
  }

  const nextManualTaskId =
    isSwitchingToDeferred && isTaskEligible(target, nowMs) ? null : targetTaskId;

  return {
    ...state,
    currentTaskId: targetTaskId,
    manualTaskId: nextManualTaskId,
    deferredTaskIds: nextDeferred,
    timer: null,
    directiveSeq: state.directiveSeq + 1
  };
}

export function cancelQueueJump(state: HostState, clock: DomainClock = {}): HostState {
  if (!state.manualTaskId || state.manualTaskId !== state.currentTaskId) return state;
  const nowMs = clock.nowMs ?? Date.now();
  const rng = clock.rng ?? Math.random;
  const taskIds = new Set(state.tasks.map((t) => t.id));
  const validDeferred = state.deferredTaskIds.filter((id) => taskIds.has(id));
  const restoredId =
    validDeferred.find((id) => {
      const candidate = state.tasks.find((t) => t.id === id);
      return !!candidate && isTaskEligible(candidate, nowMs);
    }) ?? 0;
  const nextDeferred = restoredId
    ? validDeferred.filter((id) => id !== restoredId)
    : validDeferred;
  const nextId = restoredId || pickNextTask(state.tasks, 0, nowMs, rng);

  return {
    ...state,
    currentTaskId: nextId,
    manualTaskId: null,
    deferredTaskIds: nextDeferred,
    timer: null,
    directiveSeq: nextId ? state.directiveSeq + 1 : state.directiveSeq
  };
}

export function addTask(state: HostState, payload: TaskInput): HostState {
  const maxActiveTaskId = state.tasks.reduce((m, t) => Math.max(m, t.id), 0);
  const maxLedgerTaskId = state.ledger.reduce(
    (m, e) => (typeof e.taskId === 'number' && Number.isFinite(e.taskId) ? Math.max(m, e.taskId) : m),
    0
  );
  const newId = Math.max(100, maxActiveTaskId, maxLedgerTaskId) + 1;
  const minIntervalMinutes = Math.max(0, payload.minIntervalMinutes);
  const repeatMode: RepeatMode = minIntervalMinutes < 1440 ? 'multi' : 'once';
  const newTask: TaskItem = {
    id: newId,
    title: payload.title,
    desc: payload.desc || '按指令认真执行，完成后自动抽下一条。',
    minutes: payload.minutes,
    ratePerMin: payload.ratePerMin,
    coins: calcTaskReward(payload.ratePerMin, payload.minutes),
    startTime: payload.startTime,
    endTime: payload.endTime,
    timeWindows: payload.timeWindows,
    weekdays: payload.weekdays,
    repeatMode,
    minIntervalMinutes,
    skipLunchBreak: Boolean(payload.skipLunchBreak),
    ...(payload.media ? { media: normalizeTaskMedia(payload.media) } : {}),
    completedCount: 0
  };
  return {
    ...state,
    tasks: [newTask, ...state.tasks]
  };
}

export function hasTaskInputChanged(task: TaskItem, patch: TaskInput): boolean {
  const prevWindows = getTaskTimeWindows(task);
  const nextWindows =
    patch.timeWindows && patch.timeWindows.length > 0
      ? patch.timeWindows
      : [{ startTime: patch.startTime, endTime: patch.endTime }];
  const prevWeekdays = task.weekdays && task.weekdays.length > 0 ? task.weekdays : ALL_WEEKDAYS;
  const nextWeekdays = patch.weekdays && patch.weekdays.length > 0 ? patch.weekdays : ALL_WEEKDAYS;
  const prevMinInterval = getTaskMinIntervalMinutes(task);
  const nextMinInterval = Math.max(0, patch.minIntervalMinutes);
  const prevSkipLunch = Boolean(task.skipLunchBreak);
  const nextSkipLunch =
    patch.skipLunchBreak === undefined ? prevSkipLunch : Boolean(patch.skipLunchBreak);
  const prevMedia = task.media ? normalizeTaskMedia(task.media) : undefined;
  const nextMedia =
    patch.media === undefined
      ? prevMedia
      : patch.media === null
        ? undefined
        : normalizeTaskMedia(patch.media);

  return (
    task.title.trim() !== patch.title.trim() ||
    (task.desc ?? '').trim() !== (patch.desc ?? '').trim() ||
    task.minutes !== patch.minutes ||
    task.ratePerMin !== patch.ratePerMin ||
    !sameTimeWindows(prevWindows, nextWindows) ||
    !sameNumbers(prevWeekdays, nextWeekdays) ||
    prevMinInterval !== nextMinInterval ||
    prevSkipLunch !== nextSkipLunch ||
    (prevMedia?.url ?? '') !== (nextMedia?.url ?? '') ||
    (prevMedia?.kind ?? '') !== (nextMedia?.kind ?? '')
  );
}

export function editTask(state: HostState, id: number, patch: TaskInput): HostState {
  const prevTask = state.tasks.find((t) => t.id === id);
  if (!prevTask || !hasTaskInputChanged(prevTask, patch)) {
    return state;
  }
  const coins = calcTaskReward(patch.ratePerMin, patch.minutes);
  const minIntervalMinutes = Math.max(0, patch.minIntervalMinutes);
  const repeatMode: RepeatMode = minIntervalMinutes < 1440 ? 'multi' : 'once';
  const nextTotalSec = Math.max(0, patch.minutes * 60);
  const prevTitleKey = prevTask.title.trim();
  const isPrevTitleUnique =
    Boolean(prevTitleKey) &&
    state.tasks.filter((t) => t.title.trim() === prevTitleKey).length === 1;
  const nextLedger =
    prevTask.title !== patch.title
      ? state.ledger.map((e) => {
          if (e.taskId === id) {
            return { ...e, taskId: id, title: patch.title };
          }
          if (
            isPrevTitleUnique &&
            e.taskId === undefined &&
            e.mistakeId === undefined &&
            e.amount > 0 &&
            e.title.trim() === prevTitleKey
          ) {
            return { ...e, taskId: id, title: patch.title };
          }
          return e;
        })
      : state.ledger;
  return {
    ...state,
    timer:
      state.timer && state.timer.taskId === id && state.timer.totalSec !== nextTotalSec
        ? null
        : state.timer,
    tasks: state.tasks.map((t) =>
      t.id === id
        ? {
            ...t,
            ...patch,
            minIntervalMinutes,
            repeatMode,
            coins,
            skipLunchBreak:
              patch.skipLunchBreak === undefined
                ? Boolean(t.skipLunchBreak)
                : Boolean(patch.skipLunchBreak),
            ...(t.sourcePublicId
              ? {
                  sourcePublicId: undefined,
                  sourceOwnerName: undefined,
                  isPublic: false,
                  publicId: undefined
                }
              : {}),
            ...(patch.media === null
              ? { media: undefined, mediaCleared: true }
              : patch.media !== undefined
                ? { media: normalizeTaskMedia(patch.media), mediaCleared: undefined }
                : {})
          }
        : t
    ),
    ledger: nextLedger
  };
}

export function deleteTask(
  state: HostState,
  id: number,
  clock: DomainClock = {}
): { ok: true; state: HostState } | { ok: false; reason: 'min_one_task' } {
  if (state.tasks.length <= 1) {
    return { ok: false, reason: 'min_one_task' };
  }
  const remaining = state.tasks.filter((t) => t.id !== id);
  const nextDeferred = state.deferredTaskIds.filter((tid) => tid !== id);
  if (state.currentTaskId !== id) {
    return { ok: true, state: { ...state, tasks: remaining, deferredTaskIds: nextDeferred } };
  }
  const nowMs = clock.nowMs ?? Date.now();
  const rng = clock.rng ?? Math.random;
  const restoredId =
    nextDeferred.find((tid) => {
      const candidate = remaining.find((t) => t.id === tid);
      return !!candidate && isTaskEligible(candidate, nowMs);
    }) ?? 0;
  const finalDeferred = restoredId
    ? nextDeferred.filter((tid) => tid !== restoredId)
    : nextDeferred;
  const nextId = restoredId || pickNextTask(remaining, 0, nowMs, rng);
  return {
    ok: true,
    state: {
      ...state,
      tasks: remaining,
      deferredTaskIds: finalDeferred,
      currentTaskId: nextId,
      manualTaskId: null,
      timer: null
    }
  };
}

export function addLedgerEntry(
  state: HostState,
  input: { title: string; amount: number; at?: string },
  clock: DomainClock = {}
): {
  state: HostState;
  entry: LedgerEntry;
  hadStreak: boolean;
  eligibility: EligibilityChanges;
} {
  const nowMs = clock.nowMs ?? Date.now();
  const amount = round2(input.amount);
  const isDeduction = amount < 0;
  const hadStreak = isDeduction && state.streak > 0;
  const entry: LedgerEntry = {
    id: nextLedgerId(state.ledger, nowMs),
    title: input.title,
    amount,
    at: input.at || nowStamp(nowMs)
  };
  const nextRaw: HostState = {
    ...state,
    streak: isDeduction ? 0 : state.streak,
    coins: round2(state.coins + amount),
    ledger: [...state.ledger, entry]
  };
  const checked = enforceEligibility(nextRaw);
  return { state: checked.state, entry, hadStreak, eligibility: checked.eligibility };
}

export function editLedgerEntry(
  state: HostState,
  id: number,
  patch: { title: string; amount: number }
): { state: HostState; eligibility: EligibilityChanges } | null {
  const target = state.ledger.find((e) => e.id === id);
  if (!target) return null;
  const amount = round2(patch.amount);
  const diff = amount - target.amount;
  const resolvedCurrentTitle = resolveLedgerEntryTitle(target, state.tasks, state.mistakes);
  const titleChanged = patch.title !== resolvedCurrentTitle;
  const signChanged = Math.sign(amount) !== Math.sign(target.amount);
  const shouldRelink = titleChanged || signChanged;
  const trimmedNextTitle = patch.title.trim();
  const relinkedTaskId =
    shouldRelink && amount > 0 && trimmedNextTitle
      ? buildUniqueTitleIdMap(state.tasks).get(trimmedNextTitle)
      : undefined;
  const relinkedMistakeId =
    shouldRelink && amount < 0 && trimmedNextTitle
      ? buildUniqueTitleIdMap(state.mistakes).get(trimmedNextTitle)
      : undefined;
  const nextRaw: HostState = {
    ...state,
    coins: round2(state.coins + diff),
    ledger: state.ledger.map((e) => {
      if (e.id !== id) return e;
      if (shouldRelink) {
        const { taskId: _taskId, mistakeId: _mistakeId, ...rest } = e;
        const updated: LedgerEntry = { ...rest, title: patch.title, amount };
        if (relinkedTaskId !== undefined) updated.taskId = relinkedTaskId;
        else if (relinkedMistakeId !== undefined) updated.mistakeId = relinkedMistakeId;
        return updated;
      }
      return { ...e, title: patch.title, amount };
    })
  };
  return enforceEligibility(nextRaw);
}

export function deleteLedgerEntry(
  state: HostState,
  id: number
): { state: HostState; deleted: LedgerEntry; eligibility: EligibilityChanges } | null {
  const target = state.ledger.find((e) => e.id === id);
  if (!target) return null;
  const nextRaw: HostState = {
    ...state,
    coins: round2(state.coins - target.amount),
    ledger: state.ledger.filter((e) => e.id !== id)
  };
  const checked = enforceEligibility(nextRaw);
  return { state: checked.state, deleted: target, eligibility: checked.eligibility };
}

export function addMistake(
  state: HostState,
  input: { title: string; cost: number },
  clock: DomainClock = {}
): HostState {
  const nowMs = clock.nowMs ?? Date.now();
  const maxActiveMistakeId = state.mistakes.reduce(
    (m, item) => (isSystemMistake(item) ? m : Math.max(m, item.id)),
    0
  );
  const maxLedgerMistakeId = state.ledger.reduce(
    (m, e) =>
      typeof e.mistakeId === 'number' &&
      Number.isFinite(e.mistakeId) &&
      e.mistakeId !== SYSTEM_INACTIVE_MISTAKE.id
        ? Math.max(m, e.mistakeId)
        : m,
    0
  );
  let newId = Math.max(1, maxActiveMistakeId, maxLedgerMistakeId) + 1;
  if (newId === SYSTEM_INACTIVE_MISTAKE.id) newId += 1;
  return {
    ...state,
    mistakesTouched: true,
    mistakes: [
      {
        id: newId,
        title: input.title,
        cost: round2(Math.abs(input.cost)),
        todayDate: todayStr(nowMs),
        todayCount: 0,
        totalCount: 0
      },
      ...state.mistakes
    ]
  };
}

export function editMistake(
  state: HostState,
  id: number,
  patch: { title: string; cost: number }
): HostState {
  const prevMistake = state.mistakes.find((m) => m.id === id);
  if (id === SYSTEM_INACTIVE_MISTAKE.id || (prevMistake && isSystemMistake(prevMistake))) {
    return state;
  }
  const prevTitleKey = prevMistake?.title.trim() ?? '';
  const isPrevTitleUnique =
    Boolean(prevTitleKey) &&
    state.mistakes.filter((m) => m.title.trim() === prevTitleKey).length === 1;
  const nextLedger =
    prevMistake && prevMistake.title !== patch.title
      ? state.ledger.map((e) => {
          if (e.mistakeId === id) {
            return { ...e, mistakeId: id, title: patch.title };
          }
          if (
            isPrevTitleUnique &&
            e.taskId === undefined &&
            e.mistakeId === undefined &&
            e.amount < 0 &&
            e.title.trim() === prevTitleKey
          ) {
            return { ...e, mistakeId: id, title: patch.title };
          }
          return e;
        })
      : state.ledger;
  return {
    ...state,
    mistakesTouched: true,
    mistakes: state.mistakes.map((m) =>
      m.id === id ? { ...m, title: patch.title, cost: round2(Math.abs(patch.cost)) } : m
    ),
    ledger: nextLedger
  };
}

export function deleteMistake(state: HostState, id: number): HostState {
  const target = state.mistakes.find((m) => m.id === id);
  if (id === SYSTEM_INACTIVE_MISTAKE.id || (target && isSystemMistake(target))) {
    return state;
  }
  return {
    ...state,
    mistakesTouched: true,
    mistakes: state.mistakes.filter((m) => m.id !== id)
  };
}

export function triggerMistake(
  state: HostState,
  selector: { id?: number; title?: string },
  clock: DomainClock = {}
):
  | {
      ok: true;
      state: HostState;
      mistake: MistakeItem;
      entry: LedgerEntry;
      hadStreak: boolean;
      eligibility: EligibilityChanges;
    }
  | {
      ok: false;
      reason: 'not_found' | 'invalid_cost' | 'system_readonly';
      available?: { id: number; title: string; cost: number }[];
    } {
  const target =
    selector.id !== undefined && Number.isFinite(selector.id)
      ? state.mistakes.find((m) => m.id === selector.id)
      : selector.title
        ? state.mistakes.find((m) => m.title.trim() === selector.title!.trim())
        : undefined;

  if (isSystemMistakeSelector(target, selector)) {
    return { ok: false, reason: 'system_readonly' };
  }

  if (!target) {
    return {
      ok: false,
      reason: 'not_found',
      available: state.mistakes
        .filter((m) => !isSystemMistake(m))
        .map((m) => ({ id: m.id, title: m.title, cost: m.cost }))
    };
  }

  const cost = round2(Math.abs(Number(target.cost) || 0));
  if (cost <= 0) {
    return { ok: false, reason: 'invalid_cost' };
  }

  const nowMs = clock.nowMs ?? Date.now();
  const today = todayStr(nowMs);
  const at = nowStamp(nowMs);
  const hadStreak = state.streak > 0;
  const entry: LedgerEntry = {
    id: nextLedgerId(state.ledger, nowMs),
    title: target.title,
    amount: -cost,
    at,
    mistakeId: target.id
  };
  const nextLedger = [...state.ledger, entry];
  const derived = deriveMistakeLedgerStats(state.mistakes, nextLedger, nowMs).byId.get(target.id);
  let updatedMistake: MistakeItem = target;
  const nextMistakes = state.mistakes.map((m) => {
    if (m.id !== target.id) return m;
    updatedMistake = {
      ...m,
      cost,
      todayDate: today,
      todayCount: derived?.todayCount ?? 1,
      totalCount: derived?.totalCount ?? 1
    };
    return updatedMistake;
  });

  const nextRaw: HostState = {
    ...state,
    mistakesTouched: true,
    streak: 0,
    coins: round2(state.coins - cost),
    mistakes: nextMistakes,
    ledger: nextLedger
  };
  const checked = enforceEligibility(nextRaw);
  return {
    ok: true,
    state: checked.state,
    mistake: updatedMistake,
    entry,
    hadStreak,
    eligibility: checked.eligibility
  };
}

export function settleInactiveDays(
  state: HostState,
  clock: DomainClock = {}
): {
  state: HostState;
  penalizedDays: string[];
  totalPenalty: number;
  eligibility: EligibilityChanges;
} {
  const nowMs = clock.nowMs ?? Date.now();
  const today = dateKeyCN(nowMs);
  const todayUtcMs = parseDateKeyUTC(today)!;
  const mistakes = ensureSystemMistakes(state.mistakes);
  const mistakesChanged = mistakes !== state.mistakes;

  const lastCheckDate = state.lastActivityCheckDate;
  const lastCheckMs = typeof lastCheckDate === 'string' ? parseDateKeyUTC(lastCheckDate) : null;
  if (lastCheckMs === null || lastCheckDate! > today) {
    return {
      state: {
        ...state,
        mistakes,
        lastActivityCheckDate: today
      },
      penalizedDays: [],
      totalPenalty: 0,
      eligibility: {}
    };
  }

  if (lastCheckDate === today) {
    if (!mistakesChanged) {
      return { state, penalizedDays: [], totalPenalty: 0, eligibility: {} };
    }
    return {
      state: { ...state, mistakes },
      penalizedDays: [],
      totalPenalty: 0,
      eligibility: {}
    };
  }

  const DAY_MS = 24 * 3600_000;
  const earliestUtcMs = todayUtcMs - 365 * DAY_MS;
  const startUtcMs = Math.max(lastCheckMs, earliestUtcMs);

  const incomeDays = new Set<string>();
  const penalizedDateKeys = new Set<string>();
  for (const e of state.ledger) {
    const key = entryDateKey(e.at);
    if (!key) continue;
    if (e.amount > 0) incomeDays.add(key);
    if (e.mistakeId === SYSTEM_INACTIVE_MISTAKE.id) penalizedDateKeys.add(key);
  }

  let nextLedger = state.ledger;
  const penalizedDays: string[] = [];

  for (let dayUtcMs = startUtcMs; dayUtcMs < todayUtcMs; dayUtcMs += DAY_MS) {
    const dayKey = toUTCDateKey(new Date(dayUtcMs));
    if (incomeDays.has(dayKey) || penalizedDateKeys.has(dayKey)) continue;
    if (nextLedger === state.ledger) nextLedger = [...state.ledger];
    const dayEndMs = dayUtcMs + DAY_MS - 1000 - CN_OFFSET_MS;
    nextLedger.push({
      id: nextLedgerId(nextLedger, dayEndMs),
      title: SYSTEM_INACTIVE_MISTAKE.title,
      amount: -SYSTEM_INACTIVE_MISTAKE.cost,
      at: `${dayKey} 23:59:59`,
      mistakeId: SYSTEM_INACTIVE_MISTAKE.id
    });
    penalizedDays.push(dayKey);
  }

  if (penalizedDays.length === 0) {
    return {
      state: {
        ...state,
        mistakes,
        lastActivityCheckDate: today
      },
      penalizedDays: [],
      totalPenalty: 0,
      eligibility: {}
    };
  }

  const totalPenalty = round2(penalizedDays.length * SYSTEM_INACTIVE_MISTAKE.cost);
  const nextCoins = round2(state.coins - totalPenalty);
  const derived = deriveMistakeLedgerStats(mistakes, nextLedger, nowMs).byId.get(
    SYSTEM_INACTIVE_MISTAKE.id
  );
  const updatedMistakes = mistakes.map((m) =>
    m.id === SYSTEM_INACTIVE_MISTAKE.id
      ? {
          ...m,
          todayDate: todayStr(nowMs),
          todayCount: derived?.todayCount ?? 0,
          totalCount: derived?.totalCount ?? penalizedDays.length
        }
      : m
  );

  const nextRaw: HostState = {
    ...state,
    coins: nextCoins,
    streak: 0,
    mistakes: updatedMistakes,
    ledger: nextLedger,
    lastActivityCheckDate: today
  };
  const checked = enforceEligibility(nextRaw);
  return {
    state: checked.state,
    penalizedDays,
    totalPenalty,
    eligibility: checked.eligibility
  };
}

// ── Worker 局部 JSON 记录适配辅助（复用同一套纯领域规则，保留未知字段） ──

export function addLedgerEntryOnRecord(
  rawState: Record<string, unknown>,
  input: { title: string; amount: number; at?: string },
  clock: DomainClock = {}
): { state: Record<string, unknown>; entry: LedgerEntry; coins: number } {
  const nowMs = clock.nowMs ?? Date.now();
  const ledger = normalizeLedgerList(rawState.ledger, nowMs);
  const coins = Number.isFinite(Number(rawState.coins)) ? Number(rawState.coins) : 0;
  const amount = round2(input.amount);
  const entry: LedgerEntry = {
    id: nextLedgerId(ledger, nowMs),
    title: input.title,
    amount,
    at: input.at || nowStamp(nowMs)
  };
  const nextCoins = round2(coins + amount);
  const nextRaw: Record<string, unknown> = {
    ...rawState,
    coins: nextCoins,
    streak: amount < 0 ? 0 : rawState.streak,
    ledger: [...ledger, entry]
  };
  const enforced = enforceEligibilityOnRecord(nextRaw);
  return { state: enforced, entry, coins: nextCoins };
}

export function deleteLedgerEntryOnRecord(
  rawState: Record<string, unknown>,
  targetId: number,
  clock: DomainClock = {}
): { state: Record<string, unknown>; deleted: LedgerEntry; coins: number } | null {
  const ledger = normalizeLedgerList(rawState.ledger, clock.nowMs);
  const target = ledger.find((e) => Number(e.id) === targetId);
  if (!target) return null;
  const coins = Number.isFinite(Number(rawState.coins)) ? Number(rawState.coins) : 0;
  const nextCoins = round2(coins - target.amount);
  const nextRaw: Record<string, unknown> = {
    ...rawState,
    coins: nextCoins,
    ledger: ledger.filter((e) => Number(e.id) !== targetId)
  };
  const enforced = enforceEligibilityOnRecord(nextRaw);
  return { state: enforced, deleted: target, coins: nextCoins };
}

export function triggerMistakeOnRecord(
  rawState: Record<string, unknown>,
  selector: { id?: number; title?: string },
  clock: DomainClock = {}
):
  | { state: Record<string, unknown>; mistake: MistakeItem; entry: LedgerEntry; coins: number }
  | {
      error: 'not_found' | 'invalid_cost' | 'system_readonly';
      available?: { id: number; title: string; cost: number }[];
    } {
  const nowMs = clock.nowMs ?? Date.now();
  const mistakes = normalizeMistakeList(rawState.mistakes);
  const target =
    selector.id !== undefined && Number.isFinite(selector.id)
      ? mistakes.find((m) => m.id === selector.id)
      : selector.title
        ? mistakes.find((m) => m.title.trim() === selector.title!.trim())
        : undefined;

  if (isSystemMistakeSelector(target, selector)) {
    return { error: 'system_readonly' };
  }

  if (!target) {
    return {
      error: 'not_found',
      available: mistakes
        .filter((m) => !isSystemMistake(m))
        .map((m) => ({ id: m.id, title: m.title, cost: m.cost }))
    };
  }

  const cost = round2(Math.abs(Number(target.cost) || 0));
  if (cost <= 0) {
    return { error: 'invalid_cost' };
  }

  const today = todayStr(nowMs);
  const at = nowStamp(nowMs);
  const ledger = resolveRecordLedger(rawState, nowMs);
  const entry: LedgerEntry = {
    id: nextLedgerId(ledger, nowMs),
    title: target.title,
    amount: -cost,
    at,
    mistakeId: target.id
  };
  const nextLedger = [...ledger, entry];
  const derived = deriveMistakeLedgerStats(mistakes, nextLedger, nowMs).byId.get(target.id);
  const rawMistakes = Array.isArray(rawState.mistakes)
    ? (rawState.mistakes as Record<string, unknown>[])
    : [];
  let updatedMistake: MistakeItem = target;
  const nextMistakes = mistakes.map((m, idx) => {
    const rawBase = rawMistakes[idx] && typeof rawMistakes[idx] === 'object' ? rawMistakes[idx] : m;
    if (m.id !== target.id) return rawBase;
    const nextTodayCount = derived?.todayCount ?? 1;
    const nextTotalCount = derived?.totalCount ?? 1;
    updatedMistake = {
      ...m,
      cost,
      todayDate: today,
      todayCount: nextTodayCount,
      totalCount: nextTotalCount
    };
    return {
      ...rawBase,
      id: m.id,
      title: m.title,
      cost,
      todayDate: today,
      todayCount: nextTodayCount,
      totalCount: nextTotalCount
    };
  });

  const coins = Number.isFinite(Number(rawState.coins)) ? Number(rawState.coins) : 0;
  const nextCoins = round2(coins - cost);
  const nextRaw: Record<string, unknown> = {
    ...rawState,
    coins: nextCoins,
    streak: 0,
    mistakesTouched: true,
    mistakes: nextMistakes,
    ledger: nextLedger
  };
  const enforced = enforceEligibilityOnRecord(nextRaw);
  return { state: enforced, mistake: updatedMistake, entry, coins: nextCoins };
}

export function undoLatestMistakeOnRecord(
  rawState: Record<string, unknown>,
  selector: { id?: number; title?: string },
  clock: DomainClock = {}
):
  | { state: Record<string, unknown>; mistake: MistakeItem; undone: LedgerEntry; coins: number }
  | {
      error: 'not_found' | 'system_readonly' | 'no_record';
      available?: { id: number; title: string; cost: number }[];
    } {
  const nowMs = clock.nowMs ?? Date.now();
  const normalizedMistakes = normalizeMistakeList(rawState.mistakes);
  const mistakes = normalizedMistakes.length > 0 ? normalizedMistakes : DEFAULT_MISTAKES;
  const target =
    selector.id !== undefined && Number.isFinite(selector.id)
      ? mistakes.find((m) => m.id === selector.id)
      : selector.title
        ? mistakes.find((m) => m.title.trim() === selector.title!.trim())
        : undefined;

  if (isSystemMistakeSelector(target, selector)) {
    return { error: 'system_readonly' };
  }

  if (!target) {
    return {
      error: 'not_found',
      available: mistakes
        .filter((m) => !isSystemMistake(m))
        .map((m) => ({ id: m.id, title: m.title, cost: m.cost }))
    };
  }

  const ledger = resolveRecordLedger(rawState, nowMs);
  const targetTitle = target.title.trim();
  let latestEntry: LedgerEntry | undefined;
  for (let i = ledger.length - 1; i >= 0; i--) {
    const e = ledger[i];
    if (
      e.mistakeId === target.id ||
      (e.mistakeId === undefined &&
        e.taskId === undefined &&
        e.amount < 0 &&
        e.title.trim() === targetTitle)
    ) {
      latestEntry = e;
      break;
    }
  }

  if (!latestEntry) {
    return { error: 'no_record' };
  }

  const stateForDelete =
    Array.isArray(rawState.ledger) && rawState.ledger.length > 0
      ? rawState
      : { ...rawState, ledger };
  const delResult = deleteLedgerEntryOnRecord(stateForDelete, latestEntry.id, clock);
  if (!delResult) {
    return { error: 'no_record' };
  }

  const today = todayStr(nowMs);
  const nextLedger = normalizeLedgerList(delResult.state.ledger, nowMs);
  const derived = deriveMistakeLedgerStats(mistakes, nextLedger, nowMs).byId.get(target.id);
  const rawMistakes = Array.isArray(rawState.mistakes)
    ? (rawState.mistakes as Record<string, unknown>[])
    : [];
  let updatedMistake: MistakeItem = target;
  const nextMistakes = mistakes.map((m, idx) => {
    const rawBase =
      rawMistakes[idx] && typeof rawMistakes[idx] === 'object' ? rawMistakes[idx] : m;
    if (m.id !== target.id) return rawBase;
    const nextTodayCount = derived?.todayCount ?? 0;
    const nextTotalCount = derived?.totalCount ?? 0;
    updatedMistake = {
      ...m,
      todayDate: today,
      todayCount: nextTodayCount,
      totalCount: nextTotalCount
    };
    return {
      ...rawBase,
      id: m.id,
      title: m.title,
      cost: m.cost,
      todayDate: today,
      todayCount: nextTodayCount,
      totalCount: nextTotalCount
    };
  });

  const updatedState: Record<string, unknown> = {
    ...delResult.state,
    mistakes: nextMistakes
  };

  return {
    state: updatedState,
    mistake: updatedMistake,
    undone: delResult.deleted,
    coins: delResult.coins
  };
}

// ── 公开指令与实时链接同步 ────────────────────────────────────────────

export function generatePublicTaskId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      out += chars[bytes[i] % chars.length];
    }
    return `pub_${out}`;
  }
  for (let i = 0; i < 16; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `pub_${out}`;
}

export function extractPublicTaskDefinition(task: TaskItem): PublicTaskDefinition {
  const timeWindows = getTaskTimeWindows(task).map((w) => ({
    startTime: w.startTime,
    endTime: w.endTime
  }));
  const minIntervalMinutes = getTaskMinIntervalMinutes(task);
  const repeatMode: RepeatMode = minIntervalMinutes < 1440 ? 'multi' : 'once';
  const coins = calcTaskReward(task.ratePerMin, task.minutes);
  return {
    title: task.title,
    desc: task.desc,
    minutes: task.minutes,
    ratePerMin: task.ratePerMin,
    coins,
    startTime: timeWindows[0].startTime,
    endTime: timeWindows[0].endTime,
    timeWindows,
    weekdays: [...task.weekdays],
    repeatMode,
    minIntervalMinutes,
    skipLunchBreak: Boolean(task.skipLunchBreak),
    ...(task.media ? { media: normalizeTaskMedia(task.media) } : {})
  };
}

export function normalizePublicTaskDefinition(raw: unknown): PublicTaskDefinition {
  const normalized = normalizeTask(raw, [6, 0]);
  return extractPublicTaskDefinition(normalized);
}

export function toggleTaskPublic(
  state: HostState,
  id: number,
  makePublicId: () => string = generatePublicTaskId
): { state: HostState; isPublic: boolean; task?: TaskItem } {
  const target = state.tasks.find((t) => t.id === id);
  if (!target || target.sourcePublicId) {
    return { state, isPublic: false };
  }
  const nextPublic = !target.isPublic;
  let updatedTask: TaskItem | undefined;
  const nextTasks = state.tasks.map((t) => {
    if (t.id !== id) return t;
    if (nextPublic) {
      updatedTask = {
        ...t,
        isPublic: true,
        publicId: t.publicId && t.publicId.trim() ? t.publicId.trim() : makePublicId()
      };
    } else {
      const { isPublic: _isPublic, publicId: _publicId, ...rest } = t;
      updatedTask = { ...rest };
    }
    return updatedTask;
  });
  return {
    state: { ...state, tasks: nextTasks },
    isPublic: nextPublic,
    task: updatedTask
  };
}

export function importPublicTask(
  state: HostState,
  record: PublicTaskRecord
): { ok: true; state: HostState; task: TaskItem } | { ok: false; reason: 'already_imported' | 'is_own_task' } {
  if (
    record.isMine ||
    state.tasks.some((t) => t.isPublic && t.publicId === record.publicId)
  ) {
    return { ok: false, reason: 'is_own_task' };
  }
  if (state.tasks.some((t) => t.sourcePublicId === record.publicId)) {
    return { ok: false, reason: 'already_imported' };
  }
  const maxActiveTaskId = state.tasks.reduce((m, t) => Math.max(m, t.id), 0);
  const maxLedgerTaskId = state.ledger.reduce(
    (m, e) => (typeof e.taskId === 'number' && Number.isFinite(e.taskId) ? Math.max(m, e.taskId) : m),
    0
  );
  const newId = Math.max(100, maxActiveTaskId, maxLedgerTaskId) + 1;
  const def = normalizePublicTaskDefinition(record.task);
  const newTask: TaskItem = {
    id: newId,
    title: def.title,
    desc: def.desc,
    minutes: def.minutes,
    ratePerMin: def.ratePerMin,
    coins: def.coins,
    startTime: def.startTime,
    endTime: def.endTime,
    timeWindows: def.timeWindows,
    weekdays: [...def.weekdays],
    repeatMode: def.repeatMode,
    minIntervalMinutes: def.minIntervalMinutes,
    skipLunchBreak: def.skipLunchBreak,
    sourcePublicId: record.publicId,
    sourceOwnerName: record.ownerName || '宿主',
    ...(def.media ? { media: def.media } : { mediaCleared: true }),
    completedCount: 0
  };
  return {
    ok: true,
    task: newTask,
    state: {
      ...state,
      tasks: [newTask, ...state.tasks]
    }
  };
}

function sameTimeWindows(a: TimeWindow[], b: TimeWindow[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].startTime !== b[i].startTime || a[i].endTime !== b[i].endTime) return false;
  }
  return true;
}

function sameNumbers(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function reconcileLinkedTasksOnRecord(
  rawState: Record<string, unknown>,
  publicMap: Map<string, { ownerName: string; task: PublicTaskDefinition }>,
  clock: DomainClock = {}
): { state: Record<string, unknown>; changed: boolean } {
  if (!Array.isArray(rawState.tasks)) {
    return { state: rawState, changed: false };
  }

  const rawTasks = rawState.tasks as Record<string, unknown>[];
  const hasLinked = rawTasks.some(
    (t) => t && typeof t === 'object' && typeof t.sourcePublicId === 'string' && t.sourcePublicId.trim().length > 0
  );
  if (!hasLinked) {
    return { state: rawState, changed: false };
  }

  let changed = false;
  const removedIds = new Set<number>();
  const renamedTasks = new Map<number, string>();
  const resizedTimers = new Map<number, number>();
  const nextTasks: Record<string, unknown>[] = [];

  for (const rawTask of rawTasks) {
    if (!rawTask || typeof rawTask !== 'object') {
      nextTasks.push(rawTask);
      continue;
    }
    const sourcePublicId =
      typeof rawTask.sourcePublicId === 'string' ? rawTask.sourcePublicId.trim() : '';
    if (!sourcePublicId) {
      nextTasks.push(rawTask);
      continue;
    }

    const taskId = Number(rawTask.id);
    const pub = publicMap.get(sourcePublicId);
    if (!pub) {
      changed = true;
      if (Number.isFinite(taskId)) removedIds.add(taskId);
      continue;
    }

    const currentNorm = normalizeTask(rawTask, [6, 0]);
    const currentDef = extractPublicTaskDefinition(currentNorm);
    const targetDef = normalizePublicTaskDefinition(pub.task);
    const targetOwnerName = pub.ownerName.trim() || '宿主';
    const currentOwnerName =
      typeof rawTask.sourceOwnerName === 'string' ? rawTask.sourceOwnerName.trim() : '';

    const diff =
      currentDef.title !== targetDef.title ||
      currentDef.desc !== targetDef.desc ||
      currentDef.minutes !== targetDef.minutes ||
      currentDef.ratePerMin !== targetDef.ratePerMin ||
      currentDef.coins !== targetDef.coins ||
      currentDef.startTime !== targetDef.startTime ||
      currentDef.endTime !== targetDef.endTime ||
      !sameTimeWindows(currentDef.timeWindows, targetDef.timeWindows) ||
      !sameNumbers(currentDef.weekdays, targetDef.weekdays) ||
      currentDef.repeatMode !== targetDef.repeatMode ||
      currentDef.minIntervalMinutes !== targetDef.minIntervalMinutes ||
      currentDef.skipLunchBreak !== targetDef.skipLunchBreak ||
      (currentDef.media?.url ?? '') !== (targetDef.media?.url ?? '') ||
      (currentDef.media?.kind ?? '') !== (targetDef.media?.kind ?? '') ||
      currentOwnerName !== targetOwnerName;

    if (!diff) {
      nextTasks.push(rawTask);
      continue;
    }

    changed = true;
    if (Number.isFinite(taskId)) {
      if (currentDef.title !== targetDef.title) {
        renamedTasks.set(taskId, targetDef.title);
      }
      if (currentDef.minutes !== targetDef.minutes) {
        resizedTimers.set(taskId, Math.max(0, targetDef.minutes * 60));
      }
    }

    nextTasks.push({
      ...rawTask,
      title: targetDef.title,
      desc: targetDef.desc,
      minutes: targetDef.minutes,
      ratePerMin: targetDef.ratePerMin,
      coins: targetDef.coins,
      startTime: targetDef.startTime,
      endTime: targetDef.endTime,
      timeWindows: targetDef.timeWindows,
      weekdays: [...targetDef.weekdays],
      repeatMode: targetDef.repeatMode,
      minIntervalMinutes: targetDef.minIntervalMinutes,
      skipLunchBreak: targetDef.skipLunchBreak,
      media: targetDef.media ?? undefined,
      mediaCleared: targetDef.media ? undefined : true,
      sourcePublicId,
      sourceOwnerName: targetOwnerName
    });
  }

  if (!changed) {
    return { state: rawState, changed: false };
  }

  const nextRecord: Record<string, unknown> = {
    ...rawState,
    tasks: nextTasks
  };

  if (renamedTasks.size > 0 && Array.isArray(rawState.ledger)) {
    nextRecord.ledger = (rawState.ledger as Record<string, unknown>[]).map((entry) => {
      if (!entry || typeof entry !== 'object') return entry;
      const tid = Number(entry.taskId);
      if (Number.isFinite(tid) && renamedTasks.has(tid)) {
        return { ...entry, title: renamedTasks.get(tid) };
      }
      return entry;
    });
  }

  if (rawState.timer && typeof rawState.timer === 'object') {
    const timer = rawState.timer as Record<string, unknown>;
    const timerTaskId = Number(timer.taskId);
    if (
      removedIds.has(timerTaskId) ||
      (resizedTimers.has(timerTaskId) && Number(timer.totalSec) !== resizedTimers.get(timerTaskId))
    ) {
      nextRecord.timer = null;
    }
  }

  if (removedIds.size > 0) {
    const rawDeferred = Array.isArray(rawState.deferredTaskIds)
      ? rawState.deferredTaskIds.map(Number).filter((id) => Number.isFinite(id) && !removedIds.has(id))
      : [];
    nextRecord.deferredTaskIds = rawDeferred;

    const currentTaskId = Number(rawState.currentTaskId);
    if (removedIds.has(currentTaskId)) {
      const nowMs = clock.nowMs ?? Date.now();
      const rng = clock.rng ?? Math.random;
      const normalizedRemaining = nextTasks.map((t) => normalizeTask(t, [6, 0]));
      const restoredId =
        rawDeferred.find((tid) => {
          const candidate = normalizedRemaining.find((t) => t.id === tid);
          return !!candidate && isTaskEligible(candidate, nowMs);
        }) ?? 0;
      if (restoredId) {
        nextRecord.deferredTaskIds = rawDeferred.filter((tid) => tid !== restoredId);
        nextRecord.currentTaskId = restoredId;
      } else {
        nextRecord.currentTaskId =
          normalizedRemaining.length > 0 ? pickNextTask(normalizedRemaining, 0, nowMs, rng) : 0;
      }
      nextRecord.manualTaskId = null;
      nextRecord.timer = null;
    } else if (removedIds.has(Number(rawState.manualTaskId))) {
      nextRecord.manualTaskId = null;
    }
  }

  return { state: nextRecord, changed: true };
}

export const CURATED_PUBLIC_TASKS: PublicTaskRecord[] = [
  {
    publicId: 'sys_zhan_zhuang',
    ownerName: '官方',
    isMine: false,
    updatedAt: 1767200000000,
    task: {
      title: '站桩',
      desc: '姿势松沉，结束搓手浴面收功。',
      minutes: 10,
      ratePerMin: 5,
      coins: 50,
      startTime: '06:00',
      endTime: '20:00',
      timeWindows: [{ startTime: '06:00', endTime: '20:00' }],
      weekdays: [...ALL_WEEKDAYS],
      repeatMode: 'multi',
      minIntervalMinutes: 1200,
      skipLunchBreak: true,
      media: { url: '/task-demos/zhan-zhuang.webp', kind: 'image' }
    }
  },
  {
    publicId: 'sys_heel_raise',
    ownerName: '官方',
    isMine: false,
    updatedAt: 1767000007000,
    task: {
      title: '踮脚提踵 100 次',
      desc: '站直脆弹起落，刺激小腿泵血，可分组完成。',
      minutes: 2,
      ratePerMin: 10,
      coins: 20,
      startTime: '07:00',
      endTime: '22:00',
      timeWindows: [{ startTime: '07:00', endTime: '22:00' }],
      weekdays: [...ALL_WEEKDAYS],
      repeatMode: 'multi',
      minIntervalMinutes: 180,
      skipLunchBreak: true,
      media: { url: '/task-demos/heel-raise.webp', kind: 'image' }
    }
  },
  {
    publicId: 'sys_arm_swing',
    ownerName: '官方',
    isMine: false,
    updatedAt: 1767000001000,
    task: {
      title: '甩手操 3 分钟',
      desc: '放松双肩前后自然摆臂，活络肩背气血。',
      minutes: 3,
      ratePerMin: 5,
      coins: 15,
      startTime: '08:00',
      endTime: '22:00',
      timeWindows: [{ startTime: '08:00', endTime: '22:00' }],
      weekdays: [...ALL_WEEKDAYS],
      repeatMode: 'multi',
      minIntervalMinutes: 180,
      skipLunchBreak: true,
      media: { url: '/task-demos/arm-swing.webp', kind: 'image' }
    }
  },
  {
    publicId: 'sys_meditation',
    ownerName: '官方',
    isMine: false,
    updatedAt: 1767000009000,
    task: {
      title: '正念冥想',
      desc: '盘坐闭目，放松肩颈，专注当下每一次呼吸。',
      minutes: 10,
      ratePerMin: 10,
      coins: 100,
      startTime: '06:00',
      endTime: '23:30',
      timeWindows: [{ startTime: '06:00', endTime: '23:30' }],
      weekdays: [...ALL_WEEKDAYS],
      repeatMode: 'multi',
      minIntervalMinutes: 360,
      skipLunchBreak: false,
      media: { url: '/api/media/170e9c8c2db6-1798715323173-59db30ea.webp', kind: 'image' }
    }
  }
];
