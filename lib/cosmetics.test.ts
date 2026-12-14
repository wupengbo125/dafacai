import { describe, expect, it } from 'vitest';
import {
  SOUND_OPTIONS,
  SPIRIT_OPTIONS,
  TIERED_SKIN_OPTIONS,
  detectUnlockedRewards,
  formatTierTag,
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

describe('unlock-diff detection & merging', () => {
  it('returns null when coins stay flat or decrease', () => {
    expect(detectUnlockedRewards(10_000, 10_000)).toBeNull();
    expect(detectUnlockedRewards(10_000, 5_000)).toBeNull();
  });

  it('detects crossed rank, skins, spirits, and sounds cleanly', () => {
    const diff = detectUnlockedRewards(5_000, 55_000);
    expect(diff).not.toBeNull();
    expect(diff!.rankUp?.key).toBe('ten_k');
    expect(diff!.skins.map((s) => s.key)).toContain('celestial');
    expect(diff!.spirits.map((s) => s.key)).toContain('fox');
    expect(diff!.sounds.map((s) => s.key)).toEqual(['chime']);
  });

  it('merges consecutive unlock batches without duplicating keys', () => {
    const first = detectUnlockedRewards(0, 10_000)!;
    const second = detectUnlockedRewards(5_000, 60_000)!;
    const merged = mergeUnlockRewards(first, second);
    const skinKeys = merged.skins.map((s) => s.key);
    expect(new Set(skinKeys).size).toBe(skinKeys.length);
    expect(merged.rankUp?.key).toBe('ten_k');
  });
});
