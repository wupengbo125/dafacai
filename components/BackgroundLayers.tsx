'use client';

import { useEffect, useRef } from 'react';
import type { StyleTheme } from '@/lib/host-data';

interface Dot {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  a: number;
  p: number;
}

export function BackgroundLayers({ styleTheme }: { styleTheme: StyleTheme }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let rafId = 0;
    let dots: Dot[] = [];

    const getParticleColor = () => {
      const val = getComputedStyle(document.body).getPropertyValue('--particle-color').trim();
      return val || (styleTheme === 'cyber' ? '#22d3ee' : '#facc15');
    };

    let color = getParticleColor();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const buildDots = () => {
      const count = Math.min(48, Math.floor(window.innerWidth / 12));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.4 + 0.4,
        vy: -(Math.random() * 0.24 + 0.05),
        vx: (Math.random() - 0.5) * 0.14,
        a: Math.random() * 0.45 + 0.2,
        p: Math.random() * Math.PI * 2
      }));
    };

    const loop = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const d of dots) {
        d.x += d.vx;
        d.y += d.vy;
        d.p += 0.016;
        if (d.y < -10) d.y = h + 10;
        if (d.x < -10) d.x = w + 10;
        if (d.x > w + 10) d.x = -10;

        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = d.a * (0.55 + 0.45 * Math.sin(d.p));
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(loop);
    };

    resize();
    buildDots();
    color = getParticleColor();
    rafId = requestAnimationFrame(loop);

    const onResize = () => {
      resize();
      buildDots();
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [styleTheme]);

  return (
    <>
      <div className="hud-grid" aria-hidden="true" />
      <canvas ref={canvasRef} className="fixed inset-0 z-[1] pointer-events-none" aria-hidden="true" />
      <div className="hud-scanlines" aria-hidden="true" />
    </>
  );
}
