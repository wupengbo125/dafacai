// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.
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
