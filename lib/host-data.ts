import { getSoundMinCoins, getSpiritMinCoins, getStyleMinCoins } from './unlock-thresholds';
import {
  ALL_WEEKDAYS,
  CONFIG,
  calcTaskReward,
  createDefaultState,
  isStyleUnlocked,
  normalizeHostState,
  normalizeStyleTheme,
  normalizeThemeMode,
  round2,
  type AccentTheme,
  type BaseVisualTheme,
  type HostState,
  type RarityTier,
  type RepeatMode,
  type ResolvedThemeMode,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type TaskItem,
  type ThemeMode,
  type TieredBaseSkin
} from './host-domain';

export * from './host-domain';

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

export function getThemeOption(key: StyleTheme): ThemeOption {
  return (
    ACCENT_OPTIONS.find((t) => t.key === key) ||
    BASE_ACCENT_OPTIONS.find((t) => t.key === 'mist') ||
    BASE_ACCENT_OPTIONS[0]
  );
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
  return isStyleUnlocked(key, coins);
}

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

// ── 浏览器 localStorage 适配层 ─────────────────────────────────────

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
