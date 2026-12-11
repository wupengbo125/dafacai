'use client';

import type { StyleTheme } from '@/lib/host-data';

export function BackgroundLayers({ styleTheme }: { styleTheme: StyleTheme }) {
  const isJade = styleTheme === 'jade';
  const isCelestial = styleTheme === 'celestial';

  return (
    <>
      {(isJade || isCelestial) && (
        <div
          className={`crystal-aura ${isCelestial ? 'crystal-aura-celestial' : 'crystal-aura-jade'}`}
          aria-hidden="true"
        >
          <span className="crystal-orb crystal-orb-a" />
          <span className="crystal-orb crystal-orb-b" />
          {isCelestial && <span className="crystal-orb crystal-orb-c" />}
        </div>
      )}
      <div className="hud-grid" aria-hidden="true" />
    </>
  );
}
