'use client';

import type { StyleTheme } from '@/lib/host-data';

const LUXURY_SKIN_KEYS = new Set<StyleTheme>([
  'jade',
  'celestial',
  'amethyst',
  'aurora',
  'sovereign'
]);

export function isLuxuryArtSkin(styleTheme: StyleTheme): boolean {
  return LUXURY_SKIN_KEYS.has(styleTheme);
}

export function BackgroundLayers({ styleTheme }: { styleTheme: StyleTheme }) {
  const isLuxury = isLuxuryArtSkin(styleTheme);

  return (
    <>
      {isLuxury && (
        <div
          className={`luxury-art-stage luxury-art-${styleTheme}`}
          aria-hidden="true"
        >
          <img
            src={`/skins/${styleTheme}.webp`}
            alt=""
            className="luxury-art-img"
            decoding="async"
            fetchPriority="high"
          />
          <div className="luxury-art-glow" />
          <div className="luxury-art-motes">
            <span className="luxury-mote luxury-mote-1" />
            <span className="luxury-mote luxury-mote-2" />
            <span className="luxury-mote luxury-mote-3" />
            <span className="luxury-mote luxury-mote-4" />
            <span className="luxury-mote luxury-mote-5" />
          </div>
          <div className="luxury-art-scrim" />
        </div>
      )}

      {styleTheme.startsWith('gv') && (
        <div className="theme-stage theme-stage-amethyst" aria-hidden="true">
          <div className="astral-stars" />
          <div className="astral-nebula-a" />
          <div className="astral-nebula-b" />
          <svg
            className="astral-astrolabe"
            viewBox="0 0 400 400"
            fill="none"
          >
            <circle cx="200" cy="200" r="176" stroke="currentColor" strokeWidth="0.7" strokeDasharray="3 7" opacity="0.34" />
            <circle cx="200" cy="200" r="142" stroke="currentColor" strokeWidth="0.8" opacity="0.24" />
            <circle cx="200" cy="200" r="106" stroke="currentColor" strokeWidth="0.6" strokeDasharray="10 6" opacity="0.3" />
            <ellipse cx="200" cy="200" rx="168" ry="62" transform="rotate(-24 200 200)" stroke="currentColor" strokeWidth="0.7" opacity="0.28" />
            <ellipse cx="200" cy="200" rx="168" ry="62" transform="rotate(36 200 200)" stroke="currentColor" strokeWidth="0.6" opacity="0.2" />
            <circle cx="342" cy="200" r="3" fill="currentColor" opacity="0.7" />
            <circle cx="58" cy="200" r="2.2" fill="currentColor" opacity="0.55" />
            <circle cx="200" cy="58" r="2.5" fill="currentColor" opacity="0.65" />
          </svg>
        </div>
      )}

      {!isLuxury && <div className="hud-grid" aria-hidden="true" />}
    </>
  );
}
