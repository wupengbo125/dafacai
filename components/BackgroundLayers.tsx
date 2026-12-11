'use client';

import type { StyleTheme } from '@/lib/host-data';

const CRYSTAL_THEMES = new Set<StyleTheme>([
  'jade',
  'celestial',
  'amethyst',
  'aurora',
  'sovereign'
]);

export function BackgroundLayers({ styleTheme }: { styleTheme: StyleTheme }) {
  const isCrystal = CRYSTAL_THEMES.has(styleTheme);
  const hasThirdOrb =
    styleTheme === 'celestial' ||
    styleTheme === 'amethyst' ||
    styleTheme === 'aurora' ||
    styleTheme === 'sovereign';

  return (
    <>
      {isCrystal && (
        <div className={`crystal-aura crystal-aura-${styleTheme}`} aria-hidden="true">
          <span className="crystal-orb crystal-orb-a" />
          <span className="crystal-orb crystal-orb-b" />
          {hasThirdOrb && <span className="crystal-orb crystal-orb-c" />}
        </div>
      )}
      <div className="hud-grid" aria-hidden="true" />
    </>
  );
}
