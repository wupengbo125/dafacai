// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.
import {
  getSoundMinCoins,
  getSpiritMinCoins,
  getStyleMinCoins
} from './unlock-thresholds';
import {
  isStyleUnlocked,
  type AccentTheme,
  type BaseVisualTheme,
  type RarityTier,
  type ResolvedThemeMode,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type ThemeMode,
  type TieredBaseSkin
} from './host-domain';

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

export interface SoundOption {
  key: SoundTheme;
  label: string;
  desc: string;
  minCoins: number;
  tierTag: string;
  rankLabel?: string;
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

export interface UnlockRewardPayload {
  rankUp: WealthRank | null;
  skins: ThemeOption[];
  spirits: SpiritOption[];
  sounds: SoundOption[];
}

export function formatTierTag(minCoins: number): string {
  if (!Number.isFinite(minCoins) || minCoins <= 0) return '免费';
  if (minCoins >= 10_000) {
    const wan = Math.round((minCoins / 10_000) * 10) / 10;
    return `¥${wan}万`;
  }
  if (minCoins >= 1_000 && minCoins % 1_000 === 0) {
    return `¥${minCoins / 1_000}千`;
  }
  return `¥${minCoins}`;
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

export const WEALTH_RANKS: WealthRank[] = [
  { key: 'debt', label: '负债累累', minCoins: -Infinity, tierTag: '欠款' },
  { key: 'novice', label: '初入江湖', minCoins: 0, tierTag: '起步' },
  { key: 'hundred_k', label: '小有声望', minCoins: 100_000, tierTag: '¥10万' },
  { key: 'million', label: '一方名士', minCoins: 1_000_000, tierTag: '¥100万' },
  { key: 'three_million', label: '云端行者', minCoins: 3_000_000, tierTag: '¥300万' },
  { key: 'five_million', label: '星河执掌', minCoins: 5_000_000, tierTag: '¥500万' },
  { key: 'eight_million', label: '苍穹尊者', minCoins: 8_000_000, tierTag: '¥800万' },
  { key: 'ten_million', label: '万象主宰', minCoins: 10_000_000, tierTag: '¥1000万' }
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
  {
    key: 'qianzhuang',
    label: '钱庄票号',
    swatch: '#C9A24B',
    swatchGradient: 'linear-gradient(135deg, #0a0b0e 0%, #2a2110 55%, #c9a24b 130%)',
    topBarColor: '#f4f1ea',
    topBarColorDark: '#0a0b0e'
  },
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
}

const SKIN_PALETTE_DEFS: SkinPaletteDef[] = [
  {
    base: 'lab_canola',
    label: '樱雾粉霞',
    swatch: '#DE8BB3',
    swatchGradient: 'linear-gradient(135deg, #f4e2ec 0%, #f8d8e6 52%, #e6def7 100%)',
    topBarColor: '#f4e2ec',
    topBarColorDark: '#09090d'
  },
  {
    base: 'celestial',
    label: '雾岚空间',
    swatch: '#7FA6C4',
    swatchGradient: 'linear-gradient(135deg, #c2d8e8, #7fa6c4, #557691)'
  },
  {
    base: 'lab_cow',
    label: '星梦浅紫',
    swatch: '#9B8CE0',
    swatchGradient: 'linear-gradient(135deg, #e6dff5 0%, #dcd8f8 52%, #d8e8f8 100%)',
    topBarColor: '#e6dff5',
    topBarColorDark: '#09090d'
  },
  {
    base: 'lab_cloud',
    label: '极光晨雾',
    swatch: '#7FB3D9',
    swatchGradient: 'linear-gradient(135deg, #d9e8f8 0%, #e4dbf5 55%, #f2e2ee 100%)',
    topBarColor: '#d9e8f8',
    topBarColorDark: '#09090d'
  },
  {
    base: 'amethyst',
    label: '灰紫星谕',
    swatch: '#9E8FB2',
    swatchGradient: 'linear-gradient(135deg, #cbc0d9, #9e8fb2, #6f6382)'
  },
  {
    base: 'lab_halo',
    label: '碎钻粉紫',
    swatch: '#B98AE0',
    swatchGradient: 'linear-gradient(135deg, #ece0f4 0%, #f5d8ea 52%, #d8dcf8 100%)',
    topBarColor: '#ece0f4',
    topBarColorDark: '#09090d'
  }
];

function buildTieredSkinOption(
  def: SkinPaletteDef,
  key: AccentTheme,
  rarity: RarityTier
): ThemeOption {
  const minCoins = getStyleMinCoins(key);
  return {
    key,
    visualKey: def.base,
    label: def.label,
    swatch: def.swatch,
    swatchGradient: def.swatchGradient,
    topBarColor: def.topBarColor,
    topBarColorDark: def.topBarColorDark,
    minCoins,
    tierTag: formatTierTag(minCoins),
    rarity
  };
}

export const TIERED_SKIN_OPTIONS: ThemeOption[] = SKIN_PALETTE_DEFS.flatMap((def): ThemeOption[] => [
  buildTieredSkinOption(def, def.base, 'epic'),
  buildTieredSkinOption(def, `${def.base}_legendary`, 'legendary'),
  buildTieredSkinOption(def, `${def.base}_mythic`, 'mythic')
]).sort((a, b) => (a.minCoins ?? 0) - (b.minCoins ?? 0));

export const ACCENT_OPTIONS: ThemeOption[] = [
  ...BASE_ACCENT_OPTIONS,
  ...TIERED_SKIN_OPTIONS
];


export const SOUND_OPTIONS: SoundOption[] = (
  [
    { key: 'jade', label: '清玉', desc: '清脆双音叮咚' },
    { key: 'chime', label: '星铃', desc: '通透水晶泛音' },
    { key: 'celestial', label: '仙韵', desc: '空灵五声仙磬' }
  ] as const
).map((item) => {
  const minCoins = getSoundMinCoins(item.key);
  return {
    ...item,
    minCoins,
    tierTag: formatTierTag(minCoins)
  };
});

export function getSoundOption(key: SoundTheme): SoundOption {
  return SOUND_OPTIONS.find((t) => t.key === key) || SOUND_OPTIONS[0];
}

export function getThemeOption(key: StyleTheme): ThemeOption {
  return (
    ACCENT_OPTIONS.find((t) => t.key === key) ||
    BASE_ACCENT_OPTIONS.find((t) => t.key === 'qianzhuang') ||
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

interface SpiritMetaDef {
  key: SpiritKey;
  label: string;
  title: string;
  tierTagOverride?: string;
  rarity?: RarityTier;
  category: 'mythical' | 'system';
  motion: 'fly' | 'run';
}

const MYTHICAL_SPIRIT_DEFS: SpiritMetaDef[] = [
  { key: 'fox', label: '九尾白狐', title: '霜雪灵狐', rarity: 'legendary', category: 'mythical', motion: 'run' },
  { key: 'crane', label: '云岫仙鹤', title: '星辉云鹤', rarity: 'epic', category: 'mythical', motion: 'fly' },
  { key: 'phoenix', label: '碧霄青鸾', title: '虹羽青鸾', rarity: 'legendary', category: 'mythical', motion: 'fly' },
  { key: 'dragon', label: '星渊应龙', title: '星辉灵龙', rarity: 'mythic', category: 'mythical', motion: 'fly' }
];

const SYSTEM_SPIRIT_DEFS: SpiritMetaDef[] = [
  { key: 'mycat', label: '卷毛蓝眼猫', title: '专属蓝眼卷毛猫', tierTagOverride: '专属免费', category: 'system', motion: 'run' },
  { key: 'tea', label: '月羽灵猫', title: '虹翼灵猫', rarity: 'epic', category: 'system', motion: 'run' },
  { key: 'cloud', label: '彩翼蜂鸟', title: '虹羽蜂鸟', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'butterfly', label: '幻梦蝶灵', title: '星尘彩蝶灵', rarity: 'mythic', category: 'system', motion: 'fly' },
  { key: 'scroll', label: '琉璃锦鲤', title: '流光仙鲤', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'lantern', label: '霓裳水母', title: '极光莲母', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'sword', label: '霜月灵鹿', title: '晶角灵鹿', rarity: 'epic', category: 'system', motion: 'run' },
  { key: 'butterfly_dress', label: '霓裳蝶灵', title: '轻纱彩蝶灵', rarity: 'mythic', category: 'system', motion: 'fly' },
  { key: 'coin', label: '玄光灵龟', title: '琉璃玄龟', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'orb', label: '星穹天马', title: '虹翼天马', rarity: 'legendary', category: 'system', motion: 'fly' },
  { key: 'clock', label: '极光灵蛾', title: '彩翼月蛾', rarity: 'epic', category: 'system', motion: 'fly' },
  { key: 'mech', label: '星海灵鲸', title: '极光星鲸', rarity: 'epic', category: 'system', motion: 'fly' }
];

function hydrateSpirit(def: SpiritMetaDef): SpiritOption {
  const minCoins = getSpiritMinCoins(def.key);
  return {
    key: def.key,
    label: def.label,
    title: def.title,
    minCoins,
    tierTag: def.tierTagOverride ?? formatTierTag(minCoins),
    rarity: def.rarity,
    category: def.category,
    motion: def.motion
  };
}

export const MYTHICAL_SPIRIT_OPTIONS: SpiritOption[] = MYTHICAL_SPIRIT_DEFS.map(hydrateSpirit);
export const SYSTEM_SPIRIT_OPTIONS: SpiritOption[] = SYSTEM_SPIRIT_DEFS.map(hydrateSpirit);

export const SPIRIT_OPTIONS: SpiritOption[] = [
  ...SYSTEM_SPIRIT_OPTIONS,
  ...MYTHICAL_SPIRIT_OPTIONS
].sort((a, b) => a.minCoins - b.minCoins);

export function getSpiritOption(key: SpiritKey): SpiritOption {
  return SPIRIT_OPTIONS.find((item) => item.key === key) || SPIRIT_OPTIONS[0];
}

// ── 纯解锁增量检测（供前端弹窗与单元测试复用） ────────────────────

export function detectUnlockedRewards(
  prevCoins: number,
  nextCoins: number
): UnlockRewardPayload | null {
  if (!Number.isFinite(prevCoins) || !Number.isFinite(nextCoins) || nextCoins <= prevCoins) {
    return null;
  }
  const skins = TIERED_SKIN_OPTIONS.filter((o) => {
    const m = o.minCoins ?? 0;
    return m > 0 && prevCoins < m && nextCoins >= m;
  });
  const spirits = SPIRIT_OPTIONS.filter(
    (o) => o.minCoins > 0 && prevCoins < o.minCoins && nextCoins >= o.minCoins
  );
  const sounds = SOUND_OPTIONS.filter(
    (o) => o.minCoins > 0 && prevCoins < o.minCoins && nextCoins >= o.minCoins
  );
  const prevRank = getWealthRank(prevCoins);
  const nextRank = getWealthRank(nextCoins);
  const rankUp = nextRank.minCoins > prevRank.minCoins && nextRank.minCoins > 0 ? nextRank : null;

  if (!rankUp && skins.length === 0 && spirits.length === 0 && sounds.length === 0) {
    return null;
  }
  return { rankUp, skins, spirits, sounds };
}

export function mergeUnlockRewards(
  current: UnlockRewardPayload | null,
  incoming: UnlockRewardPayload
): UnlockRewardPayload {
  const mergeByKey = <T extends { key: string }>(a: T[], b: T[]) => {
    const seen = new Set(a.map((x) => x.key));
    return [...a, ...b.filter((x) => !seen.has(x.key))];
  };
  return {
    rankUp: incoming.rankUp || current?.rankUp || null,
    skins: mergeByKey(current?.skins || [], incoming.skins),
    spirits: mergeByKey(current?.spirits || [], incoming.spirits),
    sounds: mergeByKey(current?.sounds || [], incoming.sounds)
  };
}
