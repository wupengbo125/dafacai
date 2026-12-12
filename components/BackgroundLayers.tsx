'use client';

import type { StyleTheme } from '@/lib/host-data';

export function isWorldLabTheme(styleTheme: StyleTheme): boolean {
  return styleTheme.startsWith('lab_');
}

export function BackgroundLayers({ styleTheme }: { styleTheme: StyleTheme }) {
  const isWorldLab = isWorldLabTheme(styleTheme);
  const worldSlug = isWorldLab ? styleTheme.slice(4) : '';
  return (
    <>
      {isWorldLab && (
        <div className={`world-art-stage world-art-${worldSlug}`} aria-hidden="true">
          <img
            src={`/lab-skins/${worldSlug}.webp`}
            alt=""
            className="world-art-img"
            decoding="async"
            fetchPriority="high"
          />
          <div className="world-art-veil" />
        </div>
      )}
      {styleTheme === 'jade' && (
        <div className="theme-stage theme-stage-jade" aria-hidden="true">
          <div className="cyber-perspective-grid" />
          <div className="cyber-radar-ring cyber-radar-ring-1" />
          <div className="cyber-radar-ring cyber-radar-ring-2" />
          <div className="cyber-scanbeam" />
          <span className="crystal-orb crystal-orb-a" />
          <span className="crystal-orb crystal-orb-b" />
        </div>
      )}

      {styleTheme === 'celestial' && (
        <div className="theme-stage theme-stage-celestial" aria-hidden="true">
          <div className="aurora-curtain aurora-curtain-a" />
          <div className="aurora-curtain aurora-curtain-b" />
          <span className="ice-mote ice-mote-1" />
          <span className="ice-mote ice-mote-2" />
          <span className="ice-mote ice-mote-3" />
          <span className="ice-mote ice-mote-4" />
          <span className="ice-mote ice-mote-5" />
        </div>
      )}

      {(styleTheme === 'amethyst' || styleTheme.startsWith('gv')) && (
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

      {styleTheme === 'aurora' && (
        <div className="theme-stage theme-stage-aurora" aria-hidden="true">
          <div className="mecha-diag-grid" />
          <div className="mecha-reactor" />
          <div className="mecha-streak mecha-streak-a" />
          <div className="mecha-streak mecha-streak-b" />
        </div>
      )}

      {styleTheme === 'sovereign' && (
        <div className="theme-stage theme-stage-sovereign" aria-hidden="true">
          <div className="sovereign-rays" />
          <div className="sovereign-halo" />
          <span className="gold-ember gold-ember-1" />
          <span className="gold-ember gold-ember-2" />
          <span className="gold-ember gold-ember-3" />
          <span className="gold-ember gold-ember-4" />
          <span className="gold-ember gold-ember-5" />
          <span className="gold-ember gold-ember-6" />
        </div>
      )}

      {!isWorldLab && <div className="hud-grid" aria-hidden="true" />}
    </>
  );
}
