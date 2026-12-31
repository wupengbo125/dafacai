'use client';

import type React from 'react';

export type CelebrationKind = 'coins' | 'confetti' | 'fireworks' | 'petals' | 'stars';

const CELEBRATION_KINDS: CelebrationKind[] = ['coins', 'confetti', 'fireworks', 'petals', 'stars'];

export function pickRandomCelebration(last?: CelebrationKind | null): CelebrationKind {
  const pool = last ? CELEBRATION_KINDS.filter((k) => k !== last) : CELEBRATION_KINDS;
  return pool[Math.floor(Math.random() * pool.length)] ?? 'coins';
}

const COIN_DROPS = [
  { left: 6, delay: 0.0, size: 17, drift: -10 },
  { left: 13, delay: 0.05, size: 14, drift: 8 },
  { left: 20, delay: 0.02, size: 19, drift: -6 },
  { left: 27, delay: 0.11, size: 15, drift: 12 },
  { left: 34, delay: 0.04, size: 18, drift: -8 },
  { left: 41, delay: 0.14, size: 16, drift: 6 },
  { left: 48, delay: 0.01, size: 20, drift: -4 },
  { left: 55, delay: 0.09, size: 15, drift: 10 },
  { left: 62, delay: 0.03, size: 18, drift: -11 },
  { left: 69, delay: 0.13, size: 16, drift: 7 },
  { left: 76, delay: 0.06, size: 19, drift: -7 },
  { left: 83, delay: 0.12, size: 15, drift: 9 },
  { left: 90, delay: 0.04, size: 17, drift: -8 },
  { left: 24, delay: 0.18, size: 14, drift: 6 },
  { left: 58, delay: 0.16, size: 16, drift: -9 },
  { left: 79, delay: 0.2, size: 15, drift: 5 }
];

const CONFETTI_COLORS = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#ec4899', '#a855f7', '#eab308'];

const CONFETTI_PIECES = Array.from({ length: 24 }, (_, i) => ({
  left: 4 + ((i * 19 + 7) % 92),
  delay: (i % 7) * 0.04,
  width: i % 3 === 0 ? 10 : 7,
  height: i % 2 === 0 ? 16 : 11,
  drift: ((i % 2 === 0 ? 1 : -1) * (14 + (i % 5) * 9)),
  spin: (i % 2 === 0 ? 1 : -1) * (360 + (i % 4) * 140),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]
}));

const FIREWORK_BURSTS = [
  { x: 26, y: 28, delay: 0.0, colors: ['#fbbf24', '#f97316', '#fde68a'] },
  { x: 74, y: 34, delay: 0.16, colors: ['#38bdf8', '#a855f7', '#f472b6'] },
  { x: 50, y: 22, delay: 0.3, colors: ['#34d399', '#fbbf24', '#fb7185'] }
];

const FIREWORK_RAYS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i * 360) / 12;
  const dist = i % 2 === 0 ? 68 : 50;
  const rad = (angle * Math.PI) / 180;
  return {
    dx: Math.round(Math.cos(rad) * dist),
    dy: Math.round(Math.sin(rad) * dist),
    angle
  };
});

const PETAL_COLORS = ['#fda4af', '#fbcfe8', '#fde68a', '#fecdd3', '#fed7aa'];

const PETALS = Array.from({ length: 18 }, (_, i) => ({
  left: 5 + ((i * 23 + 3) % 90),
  delay: (i % 6) * 0.055,
  size: 11 + (i % 4) * 3,
  drift: ((i % 2 === 0 ? 1 : -1) * (20 + (i % 4) * 12)),
  color: PETAL_COLORS[i % PETAL_COLORS.length]
}));

const STAR_COLORS = ['#fbbf24', '#fde047', '#f472b6', '#38bdf8', '#34d399', '#c084fc'];

const STAR_BURSTS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i * 360) / 18 + (i % 2) * 8;
  const dist = 62 + (i % 4) * 28;
  const rad = (angle * Math.PI) / 180;
  return {
    dx: Math.round(Math.cos(rad) * dist),
    dy: Math.round(Math.sin(rad) * dist),
    delay: (i % 5) * 0.035,
    size: 11 + (i % 3) * 5,
    color: STAR_COLORS[i % STAR_COLORS.length]
  };
});

export function CelebrationOverlay({ kind }: { kind: CelebrationKind }) {
  if (kind === 'coins') {
    return (
      <div className="qz-coins" aria-hidden="true">
        {COIN_DROPS.map((c, i) => (
          <span
            key={i}
            style={
              {
                left: `${c.left}%`,
                width: `${c.size}px`,
                height: `${c.size}px`,
                animationDelay: `${c.delay}s`,
                '--coin-drift': `${c.drift}px`
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  if (kind === 'confetti') {
    return (
      <div className="qz-fx-layer" aria-hidden="true">
        {CONFETTI_PIECES.map((p, i) => (
          <span
            key={i}
            className="qz-confetti-piece"
            style={
              {
                left: `${p.left}%`,
                width: `${p.width}px`,
                height: `${p.height}px`,
                backgroundColor: p.color,
                animationDelay: `${p.delay}s`,
                '--fx-drift': `${p.drift}px`,
                '--fx-spin': `${p.spin}deg`
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  if (kind === 'fireworks') {
    return (
      <div className="qz-fx-layer" aria-hidden="true">
        {FIREWORK_BURSTS.map((b, bi) => (
          <div
            key={bi}
            className="qz-fw-cluster"
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
          >
            <span
              className="qz-fw-flash"
              style={{
                animationDelay: `${b.delay}s`,
                borderColor: b.colors[0]
              }}
            />
            {FIREWORK_RAYS.map((r, ri) => (
              <span
                key={ri}
                className="qz-fw-spark"
                style={
                  {
                    backgroundColor: b.colors[ri % b.colors.length],
                    boxShadow: `0 0 8px ${b.colors[ri % b.colors.length]}`,
                    animationDelay: `${b.delay}s`,
                    '--fw-x': `${r.dx}px`,
                    '--fw-y': `${r.dy}px`,
                    '--fw-rot': `${r.angle}deg`
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (kind === 'petals') {
    return (
      <div className="qz-fx-layer" aria-hidden="true">
        {PETALS.map((p, i) => (
          <span
            key={i}
            className="qz-petal"
            style={
              {
                left: `${p.left}%`,
                width: `${p.size}px`,
                height: `${Math.round(p.size * 0.72)}px`,
                backgroundColor: p.color,
                animationDelay: `${p.delay}s`,
                '--fx-drift': `${p.drift}px`
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  return (
    <div className="qz-fx-layer" aria-hidden="true">
      {STAR_BURSTS.map((s, i) => (
        <span
          key={i}
          className="qz-star-spark"
          style={
            {
              width: `${s.size}px`,
              height: `${s.size}px`,
              backgroundColor: s.color,
              boxShadow: `0 0 10px ${s.color}`,
              animationDelay: `${s.delay}s`,
              '--star-x': `${s.dx}px`,
              '--star-y': `${s.dy}px`
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
