'use client';

import { useEffect, useRef, useState } from 'react';
import { getSpiritOption, type SpiritKey } from '@/lib/host-data';

export type CompanionMood = 'idle' | 'focus' | 'happy' | 'sad';

interface SpiritAvatarProps {
  spirit: SpiritKey;
  mood?: CompanionMood;
  size?: number;
  className?: string;
  animated?: boolean;
}

const SPIRIT_GLOW_COLOR: Record<SpiritKey, string> = {
  fox: 'rgba(182, 224, 240, 0.55)',
  crane: 'rgba(218, 226, 205, 0.55)',
  phoenix: 'rgba(116, 214, 194, 0.55)',
  dragon: 'rgba(148, 188, 246, 0.62)'
};

export function SpiritAvatar({
  spirit,
  mood = 'idle',
  size = 96,
  className = '',
  animated = true
}: SpiritAvatarProps) {
  const isHappy = mood === 'happy';
  const glow = SPIRIT_GLOW_COLOR[spirit] || 'rgba(220, 198, 145, 0.55)';

  return (
    <div
      style={{
        width: size,
        height: size,
        filter: `drop-shadow(0 8px 18px ${glow})`
      }}
      className={`relative select-none pointer-events-none ${animated ? 'spirit-hd-float' : ''} ${
        isHappy ? 'scale-105' : ''
      } ${className}`}
      aria-hidden="true"
    >
      <img
        src={`/spirits/${spirit}.webp`}
        alt=""
        width={size}
        height={size}
        decoding="async"
        className="w-full h-full object-contain spirit-hd-wing"
      />
    </div>
  );
}

/**
 * 实时 60fps HTML5 Canvas 流光星尘粒子引擎（完成任务时触发真实金光与仙气粒子爆发）
 */
export function StarlightBurstCanvas({
  active,
  spirit
}: {
  active: boolean;
  spirit?: SpiritKey | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, rect.width);
    const h = Math.max(200, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);

    const paletteMap: Record<string, string[]> = {
      fox: ['#ffffff', '#d8f3ff', '#f7e2a8', '#b8e0f5'],
      crane: ['#ffffff', '#e6f5ea', '#f5dca2', '#c8e4d8'],
      phoenix: ['#ffffff', '#a8f0df', '#f4dc9c', '#74d6c4'],
      dragon: ['#ffffff', '#b8d8ff', '#f7df9c', '#8eb6f5']
    };
    const colors = paletteMap[spirit || 'fox'] || paletteMap.fox;

    type Particle = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      life: number;
      maxLife: number;
      color: string;
    };

    const cx = w / 2;
    const cy = h * 0.56;
    const particles: Particle[] = [];
    for (let i = 0; i < 64; i++) {
      const angle = (Math.PI * 2 * i) / 64 + (Math.random() - 0.5) * 0.25;
      const speed = 1.6 + Math.random() * 4.6;
      particles.push({
        x: cx + (Math.random() - 0.5) * 28,
        y: cy + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        r: 1.4 + Math.random() * 2.8,
        life: 0,
        maxLife: 34 + Math.random() * 26,
        color: colors[i % colors.length]
      });
    }

    let raf = 0;
    let frame = 0;
    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, w, h);

      // 绕卡流光弧线粒子补充
      if (frame < 42 && frame % 2 === 0) {
        const t = (frame / 42) * Math.PI * 2;
        const ox = cx + Math.cos(t - Math.PI / 4) * (w * 0.42);
        const oy = h * 0.48 + Math.sin(t - Math.PI / 4) * (h * 0.40);
        for (let k = 0; k < 2; k++) {
          particles.push({
            x: ox + (Math.random() - 0.5) * 10,
            y: oy + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 1.1,
            vy: (Math.random() - 0.5) * 1.1 - 0.4,
            r: 1.6 + Math.random() * 2.2,
            life: 0,
            maxLife: 24 + Math.random() * 14,
            color: colors[Math.floor(Math.random() * colors.length)]
          });
        }
      }

      let alive = false;
      for (const p of particles) {
        p.life++;
        if (p.life >= p.maxLife) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy *= 0.965;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (alive && frame < 72) {
        raf = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [active, spirit]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 w-full h-full"
    />
  );
}

const DISPATCH_LINES: Record<SpiritKey, { idle: string[]; focus: string[]; happy: string[]; sad: string[] }> = {
  fox: {
    idle: ['宿主，这条指令我亲自盯着你做', '快开始吧，做完赏金立马到账', '今日灵气充沛，稳住身家'],
    focus: ['专注中，别分神，我在上面守着', '稳住节奏，时间一到就领赏'],
    happy: ['干得漂亮！赏金入账了', '连胜起势，不愧是我挑的宿主'],
    sad: ['别泄气，下一条赚回来']
  },
  crane: {
    idle: ['新令已至，请宿主从容赴约', '一步一印，财气自随清风来', '我已将任务置顶，开始吧'],
    focus: ['静心笃行，我在此处为你司时', '气定神闲，很快便能功成'],
    happy: ['善哉，此局已成，赏金落袋', '势如破竹，继续保持'],
    sad: ['小挫无妨，重整旗鼓即可']
  },
  phoenix: {
    idle: ['宿主，新指令已降，即刻出击', '青鸾巡天，这条交给你拿下', '别让赏金等太久了'],
    focus: ['计时已启，全神贯注', '保持专注，胜利就在眼前'],
    happy: ['清鸣报喜！漂亮的一笔入账', '势不可挡，下一条已备好'],
    sad: ['无碍，立刻再战一局']
  },
  dragon: {
    idle: ['御令已下，宿主请接令', '应龙坐镇，这条必须漂亮拿下', '风云已动，开始执行吧'],
    focus: ['镇守计时中，心无旁骛', '大局在握，坚持到终响'],
    happy: ['龙吟贺喜，赏金已入府库', '气吞万里，下一道令已就绪'],
    sad: ['微澜而已，下一令百倍讨回']
  }
};

type PerchSpot = 'left' | 'right' | 'center';

export function TaskCardSpirit({
  spirit,
  mood,
  dispatchKey,
  isPreview = false,
  celebrating = false,
  onTap
}: {
  spirit: SpiritKey | null;
  mood: CompanionMood;
  dispatchKey?: string | number;
  isPreview?: boolean;
  celebrating?: boolean;
  onTap?: (msg: string) => void;
}) {
  const [hop, setHop] = useState(false);
  const [lineIdx, setLineIdx] = useState(0);
  const [spot, setSpot] = useState<PerchSpot>('left');

  useEffect(() => {
    if (!spirit) return;
    setSpot('left');
    setHop(true);
    setLineIdx((n) => n + 1);
    const t = window.setTimeout(() => setHop(false), 520);
    return () => window.clearTimeout(t);
  }, [spirit, dispatchKey]);

  useEffect(() => {
    if (!spirit) return;
    const order: PerchSpot[] = ['left', 'right', 'center'];
    const id = window.setInterval(() => {
      setSpot((prev) => order[(order.indexOf(prev) + 1) % order.length]);
      setHop(true);
      window.setTimeout(() => setHop(false), 520);
    }, 8500);
    return () => window.clearInterval(id);
  }, [spirit]);

  if (!spirit) return null;

  const opt = getSpiritOption(spirit);
  const pool = DISPATCH_LINES[spirit][mood] || DISPATCH_LINES[spirit].idle;
  const bubbleText = isPreview
    ? `预览「${opt.label}」· 确认任务时我会绽放灵光绕卡飞舞`
    : pool[lineIdx % pool.length];

  const handleClick = () => {
    setHop(true);
    setLineIdx((n) => n + 1);
    setSpot((prev) => (prev === 'left' ? 'right' : 'left'));
    window.setTimeout(() => setHop(false), 480);
    if (onTap) {
      const nextLine = pool[(lineIdx + 1) % pool.length];
      onTap(isPreview ? `正在预览「${opt.label}」` : nextLine);
    }
  };

  const isRight = spot === 'right';
  const isCenter = spot === 'center';

  return (
    <div
      className={`spirit-perch-bar ${
        isRight ? 'flex-row-reverse' : isCenter ? 'justify-center' : ''
      } ${celebrating ? 'spirit-celebrate-orbit' : ''}`}
    >
      <button
        type="button"
        onClick={handleClick}
        title={opt.label}
        aria-label={`${opt.label}：${bubbleText}`}
        className={`spirit-perch-actor focus:outline-none ${hop ? 'spirit-perch-hop' : ''} ${
          celebrating ? 'halo-spirit-radiant' : ''
        }`}
      >
        <div className={`transition-transform duration-500 ${isRight ? '-scale-x-100' : ''}`}>
          <SpiritAvatar spirit={spirit} mood={mood} size={104} />
        </div>
      </button>

      {!celebrating && (
        <button
          type="button"
          onClick={handleClick}
          className={`spirit-speech-bubble ${isRight ? 'text-right spirit-speech-bubble-right' : 'text-left'}`}
        >
          <span
            className={`spirit-speech-tail ${isRight ? 'spirit-speech-tail-right' : ''}`}
            aria-hidden="true"
          />
          <span className="text-[10px] font-bold tracking-wider text-glow block leading-none mb-0.5">
            {opt.label}
          </span>
          <span className="text-xs text-text-main leading-snug block">
            {bubbleText}
          </span>
        </button>
      )}
    </div>
  );
}
