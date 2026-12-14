import { describe, expect, it } from 'vitest';
import {
  SOUND_OPTIONS,
  SPIRIT_OPTIONS,
  TIERED_SKIN_OPTIONS,
  detectUnlockedRewards,
  formatTierTag,
  getNextWealthRank,
  getWealthRank,
  mergeUnlockRewards
} from './cosmetics';
import {
  TIERED_SOUND_THRESHOLDS,
  TIERED_SPIRIT_THRESHOLDS,
  TIERED_STYLE_THRESHOLDS
} from './unlock-thresholds';

describe('cosmetics single-truth thresholds & tier tags', () => {
  it('formats tier tags consistently across yuan, thousand, and ten-thousand tiers', () => {
    expect(formatTierTag(0)).toBe('免费');
    expect(formatTierTag(300)).toBe('¥300');
    expect(formatTierTag(6_000)).toBe('¥6千');
    expect(formatTierTag(12_000)).toBe('¥1.2万');
    expect(formatTierTag(10_000_000)).toBe('¥1000万');
  });

  it('keeps catalog thresholds 1:1 aligned with unlock-thresholds.ts', () => {
    for (const t of TIERED_STYLE_THRESHOLDS) {
      const opt = TIERED_SKIN_OPTIONS.find((o) => o.key === t.key);
      expect(opt?.minCoins).toBe(t.minCoins);
    }
    for (const t of TIERED_SOUND_THRESHOLDS) {
      const opt = SOUND_OPTIONS.find((o) => o.key === t.key);
      expect(opt?.minCoins).toBe(t.minCoins);
    }
    for (const t of TIERED_SPIRIT_THRESHOLDS) {
      const opt = SPIRIT_OPTIONS.find((o) => o.key === t.key);
      expect(opt?.minCoins).toBe(t.minCoins);
    }
  });
});

describe('wealth rank progression including negative debt tier', () => {
  it('shows 负债累累 for any negative balance and advances cleanly up to 10M', () => {
    expect(getWealthRank(-0.01).label).toBe('负债累累');
    expect(getWealthRank(-500).label).toBe('负债累累');
    expect(getNextWealthRank(-500)?.label).toBe('初入江湖');
    expect(getWealthRank(0).label).toBe('初入江湖');
    expect(getWealthRank(99_999).label).toBe('初入江湖');
    expect(getWealthRank(100_000).label).toBe('小有声望');
    expect(getWealthRank(1_000_000).label).toBe('一方名士');
    expect(getWealthRank(3_000_000).label).toBe('云端行者');
    expect(getWealthRank(5_000_000).label).toBe('星河执掌');
    expect(getWealthRank(8_000_000).label).toBe('苍穹尊者');
    expect(getWealthRank(10_000_000).label).toBe('万象主宰');
    expect(getNextWealthRank(10_000_000)).toBeNull();
  });

  it('does not trigger a rank-up modal merely for paying off debt back to ¥0', () => {
    expect(detectUnlockedRewards(-100, 0)).toBeNull();
    expect(detectUnlockedRewards(-100, 50)).toBeNull();
  });
});

describe('unlock-diff detection & merging', () => {
  it('returns null when coins stay flat or decrease', () => {
    expect(detectUnlockedRewards(10_000, 10_000)).toBeNull();
    expect(detectUnlockedRewards(10_000, 5_000)).toBeNull();
  });

  it('detects crossed rank, skins, spirits, and sounds cleanly', () => {
    const diff = detectUnlockedRewards(5_000, 120_000);
    expect(diff).not.toBeNull();
    expect(diff!.rankUp?.key).toBe('hundred_k');
    expect(diff!.skins.map((s) => s.key)).toContain('celestial');
    expect(diff!.spirits.map((s) => s.key)).toContain('fox');
    expect(diff!.sounds.map((s) => s.key)).toEqual(['chime']);
  });

  it('merges consecutive unlock batches without duplicating keys', () => {
    const first = detectUnlockedRewards(0, 100_000)!;
    const second = detectUnlockedRewards(50_000, 1_000_000)!;
    const merged = mergeUnlockRewards(first, second);
    const skinKeys = merged.skins.map((s) => s.key);
    expect(new Set(skinKeys).size).toBe(skinKeys.length);
    expect(merged.rankUp?.key).toBe('million');
  });
});
