import { getSoundMinCoins, getSpiritMinCoins, getStyleMinCoins } from './unlock-thresholds';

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

export const RARITY_META: Record<RarityTier, { label: string }> = {
  epic: { label: '史诗' },
  legendary: { label: '传说' },
  mythic: { label: '典藏' }
};

export interface ThemeOption {
  key: AccentTheme;
  visualKey?: BaseVisualTheme;
  label: string;
  swatch: string;
  swatchGradient?: string;
  topBarColor?: string;
  topBarColorDark?: string;
  minCoins?: number;
  tierTag?: string;
  rarity?: RarityTier;
  rankLabel?: string;
  artSrc?: string;
}

export interface WealthRank {
  key: string;
  label: string;
  minCoins: number;
  tierTag: string;
  rarity?: RarityTier;
}

export const WEALTH_RANKS: WealthRank[] = [
  { key: 'novice', label: '初级打工人', minCoins: 0, tierTag: '起步' },
  { key: 'ten_k', label: '万元户', minCoins: 10_000, tierTag: '¥1万' },
  { key: 'hundred_k', label: '资深打工人', minCoins: 100_000, tierTag: '¥10万' },
  { key: 'million', label: '百万达人', minCoins: 1_000_000, tierTag: '¥100万' },
  { key: 'ten_million', label: '千万主宰', minCoins: 10_000_000, tierTag: '¥1000万' }
];

export function getWealthRank(coins: number): WealthRank {
  const safe = Number.isFinite(coins) ? coins : 0;
  let current = WEALTH_RANKS[0];
  for (const r of WEALTH_RANKS) {
    if (safe >= r.minCoins) current = r;
  }
  return current;
}

export function getNextWealthRank(coins: number): WealthRank | null {
  const safe = Number.isFinite(coins) ? coins : 0;
  for (const r of WEALTH_RANKS) {
    if (safe < r.minCoins) return r;
  }
  return null;
}

export function formatCompactAmount(amount: number): string {
  const n = Math.max(0, Number.isFinite(amount) ? amount : 0);
  if (n >= 100_000_000) {
    const v = Math.round((n / 100_000_000) * 100) / 100;
    return `${v}亿`;
  }
  if (n >= 10_000) {
    const v = Math.round((n / 10_000) * 10) / 10;
    return `${v}万`;
  }
  return String(Math.round(n * 100) / 100);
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

export const BASE_ACCENT_OPTIONS: ThemeOption[] = [
  { key: 'mist', label: '雾蓝', swatch: '#7296BA' },
  { key: 'cyber', label: '青石', swatch: '#4FACB8' },
  { key: 'moss', label: '松烟', swatch: '#78A388' },
  { key: 'mauve', label: '藕灰', swatch: '#C49FC0' }
];

interface SkinPaletteDef {
  base: TieredBaseSkin;
  label: string;
  swatch: string;
  swatchGradient: string;
  topBarColor?: string;
  topBarColorDark?: string;
  tiers: {
    epic: [number, string];
    legendary: [number, string];
    mythic: [number, string];
  };
}

const SKIN_PALETTE_DEFS: SkinPaletteDef[] = [
  {
    base: 'lab_canola',
    label: '樱雾粉霞',
    swatch: '#DE8BB3',
    swatchGradient: 'linear-gradient(135deg, #f4e2ec 0%, #f8d8e6 52%, #e6def7 100%)',
    topBarColor: '#f4e2ec',
    topBarColorDark: '#09090d',
    tiers: { epic: [300, '¥300'], legendary: [12_000, '¥1.2万'], mythic: [35_000, '¥3.5万'] }
  },
  {
    base: 'celestial',
    label: '雾岚空间',
    swatch: '#7FA6C4',
    swatchGradient: 'linear-gradient(135deg, #c2d8e8, #7fa6c4, #557691)',
    tiers: { epic: [6_000, '¥6千'], legendary: [400_000, '¥40万'], mythic: [1_600_000, '¥160万'] }
  },
  {
    base: 'lab_cow',
    label: '星梦浅紫',
    swatch: '#9B8CE0',
    swatchGradient: 'linear-gradient(135deg, #e6dff5 0%, #dcd8f8 52%, #d8e8f8 100%)',
    topBarColor: '#e6dff5',
    topBarColorDark: '#09090d',
    tiers: { epic: [20_000, '¥2万'], legendary: [100_000, '¥10万'], mythic: [250_000, '¥25万'] }
  },
  {
    base: 'lab_cloud',
    label: '极光晨雾',
    swatch: '#7FB3D9',
    swatchGradient: 'linear-gradient(135deg, #d9e8f8 0%, #e4dbf5 55%, #f2e2ee 100%)',
    topBarColor: '#d9e8f8',
    topBarColorDark: '#09090d',
    tiers: { epic: [60_000, '¥6万'], legendary: [1_000_000, '¥100万'], mythic: [5_800_000, '¥580万'] }
  },
  {
    base: 'amethyst',
    label: '灰紫星谕',
    swatch: '#9E8FB2',
    swatchGradient: 'linear-gradient(135deg, #cbc0d9, #9e8fb2, #6f6382)',
    tiers: { epic: [160_000, '¥16万'], legendary: [4_000_000, '¥400万'], mythic: [7_800_000, '¥780万'] }
  },
  {
    base: 'lab_halo',
    label: '碎钻粉紫',
    swatch: '#B98AE0',
    swatchGradient: 'linear-gradient(135deg, #ece0f4 0%, #f5d8ea 52%, #d8dcf8 100%)',
    topBarColor: '#ece0f4',
    topBarColorDark: '#09090d',
    tiers: { epic: [650_000, '¥65万'], legendary: [2_600_000, '¥260万'], mythic: [10_000_000, '¥1000万'] }
  }
];

export const TIERED_SKIN_OPTIONS: ThemeOption[] = SKIN_PALETTE_DEFS.flatMap((def): ThemeOption[] => [
  {
    key: def.base,
    visualKey: def.base,
    label: def.label,
    swatch: def.swatch,
    swatchGradient: def.swatchGradient,
    topBarColor: def.topBarColor,
    topBarColorDark: def.topBarColorDark,
    minCoins: getStyleMinCoins(def.base),
    tierTag: def.tiers.epic[1],
    rarity: 'epic'
  },
  {
    key: `${def.base}_legendary`,
    visualKey: def.base,
    label: def.label,
    swatch: def.swatch,
    swatchGradient: def.swatchGradient,
    topBarColor: def.topBarColor,
    topBarColorDark: def.topBarColorDark,
    minCoins: getStyleMinCoins(`${def.base}_legendary`),
    tierTag: def.tiers.legendary[1],
    rarity: 'legendary'
  },
  {
    key: `${def.base}_mythic`,
    visualKey: def.base,
    label: def.label,
    swatch: def.swatch,
    swatchGradient: def.swatchGradient,
    topBarColor: def.topBarColor,
    topBarColorDark: def.topBarColorDark,
    minCoins: getStyleMinCoins(`${def.base}_mythic`),
    tierTag: def.tiers.mythic[1],
    rarity: 'mythic'
  }
]).sort((a, b) => (a.minCoins ?? 0) - (b.minCoins ?? 0));

export const ACCENT_OPTIONS: ThemeOption[] = [
  ...BASE_ACCENT_OPTIONS,
  ...TIERED_SKIN_OPTIONS
];

export const THEME_OPTIONS = ACCENT_OPTIONS;

export type SoundTheme = 'jade' | 'chime' | 'celestial';

export interface SoundOption {
  key: SoundTheme;
  label: string;
  desc: string;
  minCoins: number;
  tierTag: string;
  rankLabel?: string;
}

export const SOUND_OPTIONS: SoundOption[] = [
  { key: 'jade', label: '清玉', desc: '清脆双音叮咚', minCoins: 0, tierTag: '免费' },
  { key: 'chime', label: '星铃', desc: '通透水晶泛音', minCoins: getSoundMinCoins('chime'), tierTag: '¥5万' },
  { key: 'celestial', label: '仙韵', desc: '空灵五声仙磬', minCoins: getSoundMinCoins('celestial'), tierTag: '¥120万' }
];

export function getSoundOption(key: SoundTheme): SoundOption {
  return SOUND_OPTIONS.find((t) => t.key === key) || SOUND_OPTIONS[0];
}

export function normalizeSoundTheme(raw: unknown): SoundTheme {
  return SOUND_OPTIONS.some((t) => t.key === raw) ? (raw as SoundTheme) : 'jade';
}

export function isSoundUnlocked(key: SoundTheme, coins: number): boolean {
  const min = getSoundOption(key).minCoins;
  if (min <= 0) return true;
  return Number.isFinite(coins) ? coins >= min : false;
}

export function resolveAllowedSoundTheme(
  soundTheme: SoundTheme,
  coins: number
): { soundTheme: SoundTheme; downgradedFrom?: SoundTheme } {
  const safeCoins = Number.isFinite(coins) ? coins : 0;
  const opt = getSoundOption(soundTheme);
  if (opt.minCoins <= 0 || safeCoins >= opt.minCoins) {
    return { soundTheme };
  }
  let fallback: SoundTheme = 'jade';
  for (const item of SOUND_OPTIONS) {
    if (safeCoins >= item.minCoins) {
      fallback = item.key;
    }
  }
  return { soundTheme: fallback, downgradedFrom: soundTheme };
}

export function getThemeOption(key: StyleTheme): ThemeOption {
  return ACCENT_OPTIONS.find((t) => t.key === key) || BASE_ACCENT_OPTIONS.find((t) => t.key === 'mist') || BASE_ACCENT_OPTIONS[0];
}

export function getSkinVisualKey(key: StyleTheme): BaseVisualTheme {
  const opt = getThemeOption(key);
  return (opt.visualKey || opt.key) as BaseVisualTheme;
}

export function getThemeTopBarColor(key: StyleTheme, resolvedMode: ResolvedThemeMode): string {
  const opt = getThemeOption(key);
  if (resolvedMode === 'dark' && opt.topBarColorDark) return opt.topBarColorDark;
  if (resolvedMode === 'light' && opt.topBarColor) return opt.topBarColor;
  return MODE_BG[resolvedMode];
}

export function isThemeUnlocked(key: StyleTheme, coins: number): boolean {
  const min = getThemeOption(key).minCoins ?? 0;
  if (min <= 0) return true;
  return Number.isFinite(coins) ? coins >= min : false;
}

export function resolveAllowedStyle(
  style: StyleTheme,
  coins: number
): { style: StyleTheme; downgradedFrom?: StyleTheme } {
  const safeCoins = Number.isFinite(coins) ? coins : 0;
  const opt = getThemeOption(style);
  const req = opt.minCoins ?? 0;
  if (req <= 0 || safeCoins >= req) {
    return { style };
  }
  let fallback: StyleTheme = 'mist';
  for (const tier of TIERED_SKIN_OPTIONS) {
    if (safeCoins >= (tier.minCoins ?? 0)) {
      fallback = tier.key;
    }
  }
  return { style: fallback, downgradedFrom: style };
}

const LEGACY_LIGHT_STYLES = new Set(['oat', 'mist', 'mauve']);
const LEGACY_DARK_STYLES = new Set(['gold', 'cyber', 'moss', 'clay']);

export function normalizeStyleTheme(raw: unknown): AccentTheme {
  if (raw === 'oat' || raw === 'gold' || raw === 'clay' || raw === 'aurora') return 'mist';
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

export interface SpiritOption {
  key: SpiritKey;
  label: string;
  title: string;
  minCoins: number;
  tierTag: string;
  rarity?: RarityTier;
  category?: 'mythical' | 'system';
  motion?: 'fly' | 'run';
}

export interface CompanionState {
  spirit: SpiritKey | null;
  hidden?: boolean;
}

export const MYTHICAL_SPIRIT_OPTIONS: SpiritOption[] = [
  { key: 'fox', label: '九尾白狐', title: '霜雪灵狐', minCoins: 8_000, tierTag: '¥8千', rarity: 'legendary', category: 'mythical', motion: 'run' },
  { key: 'crane', label: '云岫仙鹤', title: '星辉云鹤', minCoins: 260_000, tierTag: '¥26万', rarity: 'epic', category: 'mythical', motion: 'fly' },
  { key: 'phoenix', label: '碧霄青鸾', title: '虹羽青鸾', minCoins: 1_000_000, tierTag: '¥100万', rarity: 'legendary', category: 'mythical', motion: 'fly' },
  { key: 'dragon', label: '星渊应龙', title: '星辉灵龙', minCoins: 9_200_000, tierTag: '¥920万', rarity: 'mythic', category: 'mythical', motion: 'fly' }
];

export const SYSTEM_SPIRIT_OPTIONS: SpiritOption[] = [
  { key: 'mycat', label: '卷毛蓝眼猫', title: '专属蓝眼卷毛猫', minCoins: 0, tierTag: '专属免费', category: 'system', motion: 'run' },
  { key: 'tea', label: '月羽灵猫', title: '虹翼灵猫', minCoins: 500, tierTag: '¥500', rarity: 'epic', category: 'system', motion: 'run' },
  { key: 'cloud', label: '彩翼蜂鸟', title: '虹羽蜂鸟', minCoins: 25_000, tierTag: '¥2.5万', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'butterfly', label: '幻梦蝶灵', title: '星尘彩蝶灵', minCoins: 60_000, tierTag: '¥6万', rarity: 'mythic', category: 'system', motion: 'fly' },
  { key: 'scroll', label: '琉璃锦鲤', title: '流光仙鲤', minCoins: 130_000, tierTag: '¥13万', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'lantern', label: '霓裳水母', title: '极光莲母', minCoins: 450_000, tierTag: '¥45万', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'sword', label: '霜月灵鹿', title: '晶角灵鹿', minCoins: 1_500_000, tierTag: '¥150万', rarity: 'epic', category: 'system', motion: 'run' },
  { key: 'butterfly_dress', label: '霓裳蝶灵', title: '轻纱彩蝶灵', minCoins: 2_800_000, tierTag: '¥280万', rarity: 'mythic', category: 'system', motion: 'fly' },
  { key: 'coin', label: '玄光灵龟', title: '琉璃玄龟', minCoins: 3_800_000, tierTag: '¥380万', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'orb', label: '星穹天马', title: '虹翼天马', minCoins: 6_500_000, tierTag: '¥650万', rarity: 'legendary', category: 'system', motion: 'fly' },
  { key: 'clock', label: '极光灵蛾', title: '彩翼月蛾', minCoins: 8_000_000, tierTag: '¥800万', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'mech', label: '星海灵鲸', title: '极光星鲸', minCoins: 8_800_000, tierTag: '¥880万', rarity: 'epic', category: 'system', motion: 'fly' }
];

export const SPIRIT_OPTIONS: SpiritOption[] = [
  ...SYSTEM_SPIRIT_OPTIONS,
  ...MYTHICAL_SPIRIT_OPTIONS
]
  .map((item) => ({ ...item, minCoins: getSpiritMinCoins(item.key) }))
  .sort((a, b) => a.minCoins - b.minCoins);

export function getSpiritOption(key: SpiritKey): SpiritOption {
  return SPIRIT_OPTIONS.find((item) => item.key === key) || SPIRIT_OPTIONS[0];
}

export function normalizeSpiritKey(raw: unknown): SpiritKey | null {
  return SPIRIT_OPTIONS.some((item) => item.key === raw) ? (raw as SpiritKey) : null;
}

export function isSpiritUnlocked(key: SpiritKey, coins: number): boolean {
  const min = getSpiritOption(key).minCoins;
  if (min <= 0) return true;
  return Number.isFinite(coins) ? coins >= min : false;
}

export function getHighestUnlockedSpirit(coins: number): SpiritKey | null {
  const safe = Number.isFinite(coins) ? coins : 0;
  let best: SpiritKey | null = null;
  for (const item of SPIRIT_OPTIONS) {
    if (item.minCoins > 0 && safe >= item.minCoins) best = item.key;
  }
  return best;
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
  const opt = getSpiritOption(spirit);
  if (opt.minCoins <= 0 || safeCoins >= opt.minCoins) {
    return { spirit };
  }
  return { spirit: highest, downgradedFrom: spirit };
}

export function createDefaultCompanion(): CompanionState {
  return { spirit: 'mycat', hidden: false };
}

export function normalizeCompanionState(raw: unknown, coins: number): CompanionState {
  const base = createDefaultCompanion();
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
  lastDoneAt?: number;
  doneDate?: string;
  todayDate?: string;
  todayCount?: number;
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
  soundTheme: SoundTheme;
  coins: number;
  completed: number;
  streak: number;
  directiveSeq: number;
  currentTaskId: number;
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
}

export const CONFIG = {
  storageKey: 'host_system_state_v2',
  legacyStorageKey: 'host_system_state_v1',
  poolVer: 5,
  rerollMax: 3,
  rerollBaseCost: 20
} as const;

export function rerollCost(usedCount: number): number {
  if (usedCount <= 0) return 0;
  return CONFIG.rerollBaseCost * Math.pow(2, usedCount - 1);
}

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
    repeatMode: 'once',
    completedCount: 0
  },
  {
    id: 2,
    title: '站桩 20 分钟（含完整收功）',
    desc: '姿势松沉，结束搓手浴面收功。',
    minutes: 20,
    ratePerMin: 5,
    coins: 100,
    startTime: '06:00',
    endTime: '12:00',
    weekdays: [...ALL_WEEKDAYS],
    repeatMode: 'once',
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
    repeatMode: 'once',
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
    repeatMode: 'once',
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
    repeatMode: 'once',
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
    repeatMode: 'once',
    completedCount: 0
  }
];

export const DEFAULT_MISTAKES: MistakeItem[] = [
  { id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 },
  { id: 2, title: '刷短视频', cost: 30, todayDate: '', todayCount: 0, totalCount: 0 }
];

export function createDefaultState(): HostState {
  const tasks = DEFAULT_TASKS.map((t) => ({ ...t, weekdays: [...t.weekdays] }));
  const now = new Date();
  return {
    name: '宿主',
    themeMode: 'system',
    style: 'mist',
    sound: true,
    soundTheme: 'jade',
    coins: 0,
    completed: 0,
    streak: 0,
    directiveSeq: 1,
    currentTaskId: pickNextTask(tasks, 0, now),
    deferredTaskIds: [],
    poolVer: CONFIG.poolVer,
    rerollDate: todayStr(now),
    rerollCount: 0,
    rerollLockedId: null,
    tasks,
    demerits: [],
    mistakes: DEFAULT_MISTAKES.map((m) => ({ ...m })),
    mistakesTouched: false,
    ledger: [],
    timer: null,
    companion: createDefaultCompanion(),
    booted: false,
    bootDate: ''
  };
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
export function calcTaskRewardWithStreak(ratePerMin: number, minutes: number, streak: number): number {
  const base = calcTaskReward(ratePerMin, minutes);
  const mult = calcStreakMultiplier(streak);
  if (mult <= 1) return base;
  return Math.round(base * mult);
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

function isWindowScheduledNow(win: TimeWindow, days: number[], now: Date): boolean {
  const start = normalizeTimeStr(win.startTime, '00:00');
  const end = normalizeTimeStr(win.endTime, '23:59');
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const todayDay = now.getDay();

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

export function isTaskScheduledNow(task: TaskItem, now: Date = new Date()): boolean {
  const days = normalizeWeekdays(task.weekdays);
  const windows = getTaskTimeWindows(task);
  return windows.some((w) => isWindowScheduledNow(w, days, now));
}

function formatCompactDecimal(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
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

export function getTaskCooldownRemainingMs(task: TaskItem, now: Date = new Date()): number {
  const intervalMin = getTaskMinIntervalMinutes(task);
  if (intervalMin <= 0) return 0;
  if (typeof task.lastDoneAt === 'number' && Number.isFinite(task.lastDoneAt) && task.lastDoneAt > 0) {
    return Math.max(0, task.lastDoneAt + intervalMin * 60_000 - now.getTime());
  }
  if (intervalMin >= 1440 && task.doneDate === todayStr(now)) {
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    ).getTime();
    return Math.max(1, nextMidnight - now.getTime());
  }
  return 0;
}

export function isTaskEligible(task: TaskItem, now: Date = new Date()): boolean {
  if (!isTaskScheduledNow(task, now)) return false;
  return getTaskCooldownRemainingMs(task, now) === 0;
}

// 纯随机等权抽取符合当前时段与星期的可派发任务，不降权、不做均匀干预
export function pickNextTask(
  tasks: TaskItem[],
  excludeId = 0,
  now: Date = new Date()
): number {
  const pool = tasks.filter((t) => t.id !== excludeId && isTaskEligible(t, now));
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

export type ReportPeriod = 'week' | 'month' | 'year' | 'all';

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

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function entryDateKey(at: string): string {
  const raw = (at || '').slice(0, 10);
  const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return raw;
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

function sortEntriesDesc(list: LedgerEntry[]): LedgerEntry[] {
  return [...list].sort((a, b) => {
    const ka = `${entryDateKey(a.at)}${(a.at || '').slice(10)}`;
    const kb = `${entryDateKey(b.at)}${(b.at || '').slice(10)}`;
    if (ka !== kb) return ka < kb ? 1 : -1;
    return b.id - a.id;
  });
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

function weekRange(now: Date, offset: number): { start: Date; end: Date; startKey: string; endKey: string } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = today.getDay() === 0 ? 6 : today.getDay() - 1;
  const start = new Date(today);
  start.setDate(today.getDate() - day + offset * 7);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start, end, startKey: toDateKey(start), endKey: toDateKey(end) };
}

function monthRange(now: Date, offset: number): { y: number; m: number; lastDay: number; startKey: string; endKey: string } {
  const target = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const y = target.getFullYear();
  const m = target.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  return {
    y,
    m,
    lastDay,
    startKey: `${y}-${pad2(m + 1)}-01`,
    endKey: `${y}-${pad2(m + 1)}-${pad2(lastDay)}`
  };
}

// 支持按周/月/年/全部与历史偏移统计，含上期对比及趋势分桶
export function summarize(
  ledger: LedgerEntry[],
  period: ReportPeriod = 'month',
  offset = 0
): PeriodSummary {
  const safeOffset = Math.min(0, Math.trunc(offset));
  const now = new Date();
  const indexed = ledger.map((entry) => ({ entry, dk: entryDateKey(entry.at) }));

  if (period === 'all') {
    const entries = sortEntriesDesc(ledger);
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

  if (period === 'week') {
    const cur = weekRange(now, safeOffset);
    const prev = weekRange(now, safeOffset - 1);
    startKey = cur.startKey;
    endKey = cur.endKey;
    prevStartKey = prev.startKey;
    prevEndKey = prev.endKey;
    const yrPrefix = cur.start.getFullYear() !== now.getFullYear() ? `${cur.start.getFullYear()}.` : '';
    const rangeStr = `${yrPrefix}${cur.start.getMonth() + 1}.${pad2(cur.start.getDate())}–${cur.end.getMonth() + 1}.${pad2(cur.end.getDate())}`;
    label = safeOffset === 0 ? `本周 · ${rangeStr}` : safeOffset === -1 ? `上周 · ${rangeStr}` : rangeStr;
    prevLabel = '较上周';

    const weekDays = ['一', '二', '三', '四', '五', '六', '日'];
    for (let i = 0; i < 7; i++) {
      const d = new Date(cur.start);
      d.setDate(cur.start.getDate() + i);
      const dk = toDateKey(d);
      const dayItems = indexed.filter((x) => x.dk === dk).map((x) => x.entry);
      const t = calcLedgerTotals(dayItems);
      buckets.push({ key: dk, label: weekDays[i], income: t.income, outcome: t.outcome, net: t.net });
    }
  } else if (period === 'month') {
    const cur = monthRange(now, safeOffset);
    const prev = monthRange(now, safeOffset - 1);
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
    const y = now.getFullYear() + safeOffset;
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

  const entries = sortEntriesDesc(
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

export function nowStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function todayStr(d: Date = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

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
    completedCount: Number.isFinite(Number(t.completedCount)) ? Number(t.completedCount) : 0
  };
  const rawLastDoneAt = Number(t.lastDoneAt);
  if (Number.isFinite(rawLastDoneAt) && rawLastDoneAt > 0) {
    normalized.lastDoneAt = rawLastDoneAt;
  }
  if (typeof t.doneDate === 'string' && t.doneDate) normalized.doneDate = t.doneDate;
  if (typeof t.todayDate === 'string' && t.todayDate) normalized.todayDate = t.todayDate;
  if (Number.isFinite(Number(t.todayCount))) normalized.todayCount = Number(t.todayCount);
  return normalized;
}

export function normalizeHostState(raw: unknown): HostState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const rawV2 = raw as Record<string, unknown>;
  const legacyHolidayDays = normalizeWeekdays(rawV2.holidayDays, [6, 0]);
  const rawMistakes = Array.isArray(rawV2.mistakes) ? (rawV2.mistakes as MistakeItem[]) : null;
  const mistakesTouched = Boolean(rawV2.mistakesTouched);
  const mistakes =
    rawMistakes && (rawMistakes.length > 0 || mistakesTouched)
      ? rawMistakes
      : DEFAULT_MISTAKES.map((m) => ({ ...m }));

  const rawTasks = Array.isArray(rawV2.tasks) && rawV2.tasks.length > 0 ? rawV2.tasks : base.tasks;
  const normalizedTasks = rawTasks.map((t) => normalizeTask(t, legacyHolidayDays));

  const merged: HostState = {
    ...base,
    ...(rawV2 as Partial<HostState>),
    themeMode: normalizeThemeMode(rawV2.themeMode, rawV2.style),
    style: resolveAllowedStyle(
      normalizeStyleTheme(rawV2.style),
      Number.isFinite(Number(rawV2.coins)) ? round2(Number(rawV2.coins)) : 0
    ).style,
    soundTheme: resolveAllowedSoundTheme(
      normalizeSoundTheme(rawV2.soundTheme),
      Number.isFinite(Number(rawV2.coins)) ? round2(Number(rawV2.coins)) : 0
    ).soundTheme,
    coins: Number.isFinite(Number(rawV2.coins)) ? round2(Number(rawV2.coins)) : 0,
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
    companion: normalizeCompanionState(
      rawV2.companion,
      Number.isFinite(Number(rawV2.coins)) ? round2(Number(rawV2.coins)) : 0
    ),
    bootDate: typeof rawV2.bootDate === 'string' ? rawV2.bootDate : '',
    deferredTaskIds: [],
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

  // 移除已废弃的旧字段
  const legacyObj = merged as unknown as Record<string, unknown>;
  delete legacyObj.holidayDays;
  delete legacyObj.lastWindow;
  delete legacyObj.pending;

  // 预设升级：v5 以前升级替换内置任务并保留自定义任务（id ≥ 100）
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

  // 迁移暂存队列（支持新版 deferredTaskIds 或旧版 pending map）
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
          endsAt:
            rawTimer.endsAt !== null &&
            rawTimer.endsAt !== undefined &&
            Number.isFinite(Number(rawTimer.endsAt))
              ? Number(rawTimer.endsAt)
              : null
        }
      : null;
  merged.rerollLockedId =
    rawV2.rerollLockedId !== null &&
    rawV2.rerollLockedId !== undefined &&
    Number.isFinite(Number(rawV2.rerollLockedId))
      ? Number(rawV2.rerollLockedId)
      : null;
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
            .map((t: { id: number; title: string; desc?: string; exp?: number }) => {
              const total = Math.max(10, Number(t.exp ?? 20));
              const ratePerMin = round2(total / 15);
              return {
                id: t.id,
                title: t.title,
                desc: t.desc || '按系统指令完成本项行动。',
                minutes: 15,
                ratePerMin,
                coins: calcTaskReward(ratePerMin, 15),
                startTime: '06:00',
                endTime: '23:00',
                weekdays: [...ALL_WEEKDAYS],
                repeatMode: 'once' as RepeatMode,
                completedCount: 0
              };
            })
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
