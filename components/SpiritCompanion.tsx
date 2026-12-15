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
  mycat: 'rgba(130, 198, 242, 0.58)',
  fox: 'rgba(182, 224, 240, 0.55)',
  crane: 'rgba(218, 226, 205, 0.55)',
  phoenix: 'rgba(116, 214, 194, 0.55)',
  dragon: 'rgba(148, 188, 246, 0.62)',
  orb: 'rgba(246, 218, 152, 0.62)',
  scroll: 'rgba(132, 212, 186, 0.58)',
  lantern: 'rgba(245, 196, 112, 0.62)',
  sword: 'rgba(154, 214, 242, 0.60)',
  mech: 'rgba(112, 226, 248, 0.60)',
  cloud: 'rgba(214, 232, 248, 0.58)',
  tea: 'rgba(148, 214, 188, 0.56)',
  coin: 'rgba(244, 206, 114, 0.64)',
  butterfly: 'rgba(196, 174, 242, 0.60)',
  butterfly_dress: 'rgba(218, 178, 246, 0.64)',
  clock: 'rgba(232, 196, 124, 0.60)'
};

/**
 * 真实多动作序列帧灵兽引擎（4 只灵兽独立 4x3 精灵图 + 16~17fps 高帧率 + 陆行奔跑 / 空中飞降双物理状态机）
 */
const CALM_GLIDE_SPIRITS = new Set<SpiritKey>(['scroll', 'lantern', 'mech', 'coin']);

const FLYING_SPIRITS = new Set<SpiritKey>([
  'crane',
  'phoenix',
  'dragon',
  'butterfly',
  'butterfly_dress',
  'orb',
  'scroll',
  'lantern',
  'mech',
  'cloud',
  'coin',
  'clock'
]);

function SpriteFrameBox({
  spirit,
  row,
  col,
  size = 90,
  facing = 1,
  tiltDeg = 0
}: {
  spirit: SpiritKey;
  row: number;
  col: number;
  size?: number;
  facing?: 1 | -1;
  tiltDeg?: number;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/spirits/${spirit}-sheet.webp)`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${size * 4}px ${size * 3}px`,
        backgroundPosition: `-${col * size}px -${row * size}px`,
        transform: `scaleX(${facing}) rotate(${tiltDeg.toFixed(1)}deg)`,
        transformOrigin: 'center center',
        filter: 'drop-shadow(0 8px 14px rgba(24, 38, 56, 0.22))'
      }}
      aria-hidden="true"
    />
  );
}

function SpriteRunnerPet({
  spirit,
  mood,
  dispatchKey,
  isPreview = false,
  celebrating = false,
  onTap
}: {
  spirit: SpiritKey;
  mood: CompanionMood;
  dispatchKey?: string | number;
  isPreview?: boolean;
  celebrating?: boolean;
  onTap?: (msg: string) => void;
}) {
  const isFlyer = FLYING_SPIRITS.has(spirit);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [renderState, setRenderState] = useState<{
    x: number;
    y: number;
    tilt: number;
    facing: 1 | -1;
    action: 'move' | 'sit' | 'jump';
    frame: number;
  }>({ x: 14, y: isFlyer ? -120 : 0, tilt: 0, facing: 1, action: 'move', frame: 0 });
  const [lineIdx, setLineIdx] = useState(0);
  const prevActionRef = useRef<'move' | 'sit' | 'jump'>('move');

  useEffect(() => {
    if (renderState.action === 'sit' && prevActionRef.current !== 'sit') {
      setLineIdx((n) => n + 1);
    }
    prevActionRef.current = renderState.action;
  }, [renderState.action]);

  const simRef = useRef({
    x: 14,
    y: 0,
    tilt: 0,
    facing: 1 as 1 | -1,
    action: 'move' as 'move' | 'sit' | 'jump',
    frame: 0,
    frameAcc: 0,
    stateTimer: 0,
    nextSitDuration: 3.0,
    jumpLoopsLeft: 0,
    jumpProgress: 0,
    // 陆行参数（fox）
    targetX: 160,
    // 空中贝塞尔飞行参数（crane / phoenix / dragon）
    flightT: 0,
    flightDuration: 1.35,
    p0x: -40,
    p0y: -125,
    p1x: 90,
    p1y: -95,
    p2x: 160,
    p2y: 0,
    initializedSpirit: '' as string
  });

  // 触发欢呼庆祝（完成任务时）
  useEffect(() => {
    const s = simRef.current;
    if (celebrating) {
      s.action = 'jump';
      s.frame = 0;
      s.frameAcc = 0;
      s.jumpLoopsLeft = 2;
      s.jumpProgress = 0;
    }
  }, [celebrating]);

  // 切换神兽或新任务派发时：飞行神兽直接从天际斜掠飞落到任务卡上！
  useEffect(() => {
    setLineIdx((n) => n + 1);

    const trackW = trackRef.current?.clientWidth || 320;
    const petSize = 90;
    const maxX = Math.max(20, trackW - petSize - 6);
    const s = simRef.current;
    s.initializedSpirit = spirit;

    if (FLYING_SPIRITS.has(spirit)) {
      const fromLeft = Math.random() > 0.45;
      const landX = fromLeft ? maxX * (0.52 + Math.random() * 0.34) : maxX * (0.08 + Math.random() * 0.34);
      s.p0x = fromLeft ? -56 : maxX + 56;
      s.p0y = -132;
      s.p1x = (s.p0x + landX) * 0.5;
      s.p1y = -88;
      s.p2x = landX;
      s.p2y = 0;
      s.x = s.p0x;
      s.y = s.p0y;
      s.facing = landX >= s.p0x ? 1 : -1;
      s.flightT = 0;
      s.flightDuration = CALM_GLIDE_SPIRITS.has(spirit) ? 2.35 : 1.85;
      s.action = 'move';
      s.frame = 0;
      s.frameAcc = 0;
    } else {
      s.y = 0;
      s.tilt = 0;
      s.targetX = s.x < maxX / 2 ? maxX * 0.78 : maxX * 0.12;
      s.facing = s.targetX >= s.x ? 1 : -1;
      s.action = 'move';
    }

  }, [dispatchKey, spirit]);

  // 60fps 物理与行为状态机（高帧率 16~17fps 动作切帧）
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRenderState({ x: 14, y: 0, tilt: 0, facing: 1, action: 'sit', frame: 0 });
      return;
    }

    const pickNewTargetX = (curX: number, maxX: number) => {
      const candidates = [
        Math.max(4, maxX * 0.06),
        maxX * 0.34,
        maxX * 0.64,
        Math.max(4, maxX * 0.90)
      ].filter((c) => Math.abs(c - curX) > Math.max(52, maxX * 0.24));
      const list = candidates.length ? candidates : [curX < maxX / 2 ? maxX * 0.84 : maxX * 0.10];
      return list[Math.floor(Math.random() * list.length)];
    };

    let raf = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const trackW = trackRef.current?.clientWidth || 320;
      const petSize = 90;
      const maxX = Math.max(20, trackW - petSize - 6);
      const s = simRef.current;
      const flyer = FLYING_SPIRITS.has(spirit);

      if (s.action === 'jump') {
        s.frameAcc += dt * 8.5; // 8.5 fps 舒缓欢呼跃起
        s.jumpProgress += dt * 1.7;
        // 庆祝时轻盈腾空弧线
        s.y = flyer ? -Math.abs(Math.sin(s.jumpProgress * Math.PI)) * 34 : 0;
        s.tilt = 0;
        if (s.frameAcc >= 1) {
          s.frameAcc -= 1;
          s.frame += 1;
          if (s.frame >= 4) {
            s.jumpLoopsLeft -= 1;
            if (s.jumpLoopsLeft > 0) {
              s.frame = 0;
            } else {
              s.action = 'sit';
              s.y = 0;
              s.frame = 0;
              s.stateTimer = 0;
              s.nextSitDuration = 2.4 + Math.random() * 2.2;
            }
          }
        }
      } else if (s.action === 'move') {
        if (flyer) {
          // 空中二次贝塞尔曲线翱翔：起飞拉升 -> 空中滑翔 -> 优雅降落
          s.flightT = Math.min(1, s.flightT + dt / s.flightDuration);
          const u = s.flightT;
          // 丝滑缓入缓出
          const t = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          const inv = 1 - t;
          const nx = inv * inv * s.p0x + 2 * inv * t * s.p1x + t * t * s.p2x;
          const ny = inv * inv * s.p0y + 2 * inv * t * s.p1y + t * t * s.p2y;
          // 切线方向用于机身自然俯仰倾角
          const dx = 2 * inv * (s.p1x - s.p0x) + 2 * t * (s.p2x - s.p1x);
          const dy = 2 * inv * (s.p1y - s.p0y) + 2 * t * (s.p2y - s.p1y);
          s.facing = dx >= 0 ? 1 : -1;
          const rawAngle = (Math.atan2(dy, Math.abs(dx) + 1) * 180) / Math.PI;
          s.tilt = Math.max(-18, Math.min(18, rawAngle * 0.42));
          s.x = nx;
          s.y = ny;

          // 舒缓振翅/游动帧率：锦鲤/水母/灵鲸/灵龟更从容丝滑（6.5fps），其余飞行灵宠 9.5fps
          const isCalm = CALM_GLIDE_SPIRITS.has(spirit);
          const wingFps = isCalm ? (u > 0.78 ? 5.5 : 6.8) : (u > 0.78 ? 7.8 : 9.8);
          s.frameAcc += dt * wingFps;
          if (s.frameAcc >= 1) {
            s.frameAcc -= 1;
            s.frame = (s.frame + 1) % 4;
          }

          if (s.flightT >= 1) {
            s.x = Math.max(4, Math.min(maxX, s.p2x));
            s.y = 0;
            s.tilt = 0;
            s.action = 'sit';
            s.frame = 0;
            s.frameAcc = 0;
            s.stateTimer = 0;
            s.nextSitDuration = 2.6 + Math.random() * 2.8;
          }
        } else {
          // 陆行九尾白狐：高帧率 16fps 真实迈腿小跑，带起停缓冲
          const diff = s.targetX - s.x;
          const dist = Math.abs(diff);
          const speed = dist < 26 ? 62 : 92;
          if (dist <= speed * dt + 1.5) {
            s.x = Math.max(4, Math.min(maxX, s.targetX));
            s.y = 0;
            s.tilt = 0;
            s.action = 'sit';
            s.frame = 0;
            s.frameAcc = 0;
            s.stateTimer = 0;
            s.nextSitDuration = 2.6 + Math.random() * 3.0;
          } else {
            const dir: 1 | -1 = diff > 0 ? 1 : -1;
            s.facing = dir;
            s.x = Math.max(4, Math.min(maxX, s.x + dir * speed * dt));
            s.y = 0;
            s.tilt = 0;
            s.frameAcc += dt * 10.5; // 10.5 fps 舒缓迈腿小跑
            if (s.frameAcc >= 1) {
              s.frameAcc -= 1;
              s.frame = (s.frame + 1) % 4;
            }
          }
        }
      } else {
        // 停下待机（坐姿/停栖呼吸、张望、闭眼眨眼）
        s.y = 0;
        s.tilt = 0;
        s.stateTimer += dt;
        const seq = [0, 1, 0, 2, 0, 3];
        s.frame = seq[Math.floor(s.stateTimer * 1.45) % seq.length];

        if (s.stateTimer >= s.nextSitDuration) {
          const nextX = pickNewTargetX(s.x, maxX);
          if (flyer) {
            // 飞行神兽：起飞升空划出一道优美天空弧线，飞去新落点（偶尔甚至绕高空掠过）
            const highArc = Math.random() > 0.35;
            s.p0x = s.x;
            s.p0y = 0;
            s.p2x = nextX;
            s.p2y = 0;
            s.p1x = (s.x + nextX) * 0.5 + (Math.random() - 0.5) * 44;
            s.p1y = highArc ? -(76 + Math.random() * 44) : -(50 + Math.random() * 24);
            s.flightT = 0;
            s.flightDuration = CALM_GLIDE_SPIRITS.has(spirit) ? 2.15 + Math.random() * 0.65 : 1.72 + Math.random() * 0.55;
            s.facing = nextX >= s.x ? 1 : -1;
          } else {
            s.targetX = nextX;
            s.facing = nextX >= s.x ? 1 : -1;
          }
          s.action = 'move';
          s.frame = 0;
          s.frameAcc = 0;
        }
      }

      setRenderState((prev) => {
        const nx = Math.round(s.x * 10) / 10;
        const ny = Math.round(s.y * 10) / 10;
        const nt = Math.round(s.tilt * 10) / 10;
        if (
          prev.x === nx &&
          prev.y === ny &&
          prev.tilt === nt &&
          prev.facing === s.facing &&
          prev.action === s.action &&
          prev.frame === s.frame
        ) {
          return prev;
        }
        return { x: nx, y: ny, tilt: nt, facing: s.facing, action: s.action, frame: s.frame };
      });

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [spirit]);

  const opt = getSpiritOption(spirit);
  const pool = DISPATCH_LINES[spirit][mood] || DISPATCH_LINES[spirit].idle;
  const bubbleText = isPreview
    ? isFlyer
      ? `预览「${opt.label}」· 我会从天际振翅飞来落座`
      : `预览「${opt.label}」· 我会真实迈腿奔跑与跃起`
    : pool[lineIdx % pool.length];

  const handlePetTap = () => {
    const s = simRef.current;
    s.action = 'jump';
    s.frame = 0;
    s.frameAcc = 0;
    s.jumpLoopsLeft = 1;
    s.jumpProgress = 0;
    setLineIdx((n) => n + 1);
    if (onTap) {
      const nextLine = pool[(lineIdx + 1) % pool.length];
      onTap(isPreview ? `${opt.label}正在展翅互动！` : nextLine);
    }
  };

  const row = renderState.action === 'move' ? 0 : renderState.action === 'sit' ? 1 : 2;

  return (
    <div ref={trackRef} className="sprite-runner-track">
      <div
        className="sprite-runner-mover"
        style={{ transform: `translate3d(${renderState.x}px, ${renderState.y}px, 0)` }}
      >
        {!celebrating && renderState.action === 'sit' && (
          <div className="sprite-mini-bubble" role="status">
            {bubbleText}
          </div>
        )}
        <button
          type="button"
          onClick={handlePetTap}
          title={opt.label}
          aria-label={`点击互动${opt.label}`}
          className="block bg-transparent border-0 p-0 cursor-pointer focus:outline-none active:scale-95 transition-transform"
        >
          <SpriteFrameBox
            spirit={spirit}
            row={row}
            col={renderState.frame}
            size={90}
            facing={renderState.facing}
            tiltDeg={renderState.tilt}
          />
        </button>
      </div>
    </div>
  );
}

export function SpiritAvatar({
  spirit,
  mood = 'idle',
  size = 96
}: SpiritAvatarProps) {
  return <SpriteFrameBox spirit={spirit} row={mood === 'happy' ? 2 : 1} col={0} size={size} facing={1} />;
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
      mycat: ['#ffffff', '#9ad8ff', '#f5e4c4', '#72bfe8'],
      fox: ['#ffffff', '#d8f3ff', '#f7e2a8', '#b8e0f5'],
      crane: ['#ffffff', '#e6f5ea', '#f5dca2', '#c8e4d8'],
      phoenix: ['#ffffff', '#a8f0df', '#f4dc9c', '#74d6c4'],
      dragon: ['#ffffff', '#b8d8ff', '#f7df9c', '#8eb6f5'],
      orb: ['#ffffff', '#fff0b8', '#f7d88c', '#ffe9a8'],
      scroll: ['#ffffff', '#b8f0dc', '#f5dca2', '#7cc9b0'],
      lantern: ['#ffffff', '#ffe4a8', '#f6ba68', '#ffd27d'],
      sword: ['#ffffff', '#c8ecff', '#f2e0a8', '#86ccf2'],
      mech: ['#ffffff', '#9ef0ff', '#d6f8ff', '#6cd8f5'],
      cloud: ['#ffffff', '#ffe8c2', '#c8e8ff', '#f6c8e0'],
      tea: ['#ffffff', '#c8f2dc', '#f5dfa6', '#8cd4b4'],
      coin: ['#ffffff', '#ffe99c', '#f5c75c', '#fff3c4'],
      butterfly: ['#ffffff', '#e0ccff', '#c2e6ff', '#f7dfaa'],
      clock: ['#ffffff', '#f7dfa4', '#e0b868', '#fff2cc']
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
  mycat: {
    idle: ['蓝眼睛盯住你了喵，快去把这条任务做了', '铲屎的，赚完赏金记得买罐头喵', '本猫亲自在卡片上监工，快开工'],
    focus: ['乖乖蹲着陪你倒计时，不许偷懒喵', '认真干活的样子最帅了，我在上面看着'],
    happy: ['喵呜！赏金到账，今晚加餐小鱼干', '漂亮！不愧是本猫带出来的宿主'],
    sad: ['蹭蹭你，下一条立马赚回来喵']
  },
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
  },
  orb: {
    idle: ['虹翼掠空而来，宿主，新赏金已送达', '乘风踏星，这条任务一鼓作气拿下', '星穹天马就位，陪你稳赢这一局'],
    focus: ['虹光护航中，全神贯注冲向终点', '节奏极佳，倒计时结束立马领赏'],
    happy: ['踏星报喜！赏金已全额入账', '势不可挡，下一程继续高飞'],
    sad: ['轻振虹翼，下一单立刻翻盘']
  },
  scroll: {
    idle: ['琉璃锦鲤巡游至此，好运与赏金同来', '锦鲤附体！做完这条财运直接拉满', '彩尾轻摆，快开启今日好运任务'],
    focus: ['正在为你蓄满锦鲤好运，安心专注', '稳步向前，丰厚赏金就在眼前'],
    happy: ['锦鲤跃门！真金白银顺顺利利落袋', '好运爆棚，连胜势头挡不住'],
    sad: ['水波微澜而已，好运马上回来']
  },
  lantern: {
    idle: ['极光轻漾，宿主请接下这份星光任务', '霓裳微光陪着你，从容拿下这一单', '不急不躁，把赏金稳稳收入囊中'],
    focus: ['极光为你静心守时，专注此刻就好', '流光闪烁，终点就在不远处'],
    happy: ['霓光绽放！赏金温柔落袋', '今晚星运极佳，继续发光'],
    sad: ['随波轻歇片刻，下一刻重新启程']
  },
  sword: {
    idle: ['晶角生花，灵鹿踏星来报新任务', '轻跃一步，这条赏金轻松收入囊中', '霜月灵鹿在卡面陪你，出发吧'],
    focus: ['林间静谧，我在此为你守望倒计时', '沉心笃行，很快便能满载而归'],
    happy: ['灵鹿欢跃！星花盛开，赏金入账', '步履生光，下一条继续漂亮拿下'],
    sad: ['无妨，轻抖星尘再赴新程']
  },
  mech: {
    idle: ['星海灵鲸巡航抵达，大额赏金在前', '乘星海长风，把这条任务稳稳拿下', '极光尾迹已点亮，即刻启航'],
    focus: ['深海般沉静专注，干扰尽数退散', '航向笔直，胜利正在稳步靠近'],
    happy: ['星鲸跃海！海量赏金稳稳入库', '气势如虹，下一片星海等你征服'],
    sad: ['调整航向，下一程必定满载']
  },
  cloud: {
    idle: ['彩翼振风，闪电般速战速决吧宿主', '虹羽微闪，这条任务效率拉满拿下', '蜂鸟悬停盯场，快把赏金收进来'],
    focus: ['高频专注模式已开启，一鼓作气', '节奏飞快，眼看就要完美达标'],
    happy: ['虹翼报捷！干净利落拿下一笔赏金', '状态火热，下一单继续秒杀'],
    sad: ['轻振彩翼，下一秒立马反超']
  },
  tea: {
    idle: ['月羽灵猫轻跃上卡：宿主该开工啦', '彩虹小翼抖一抖，做完赏金就到手', '本喵亲自督战，这条必须稳过'],
    focus: ['乖乖坐着陪你倒计时，不许分心喵', '专注的宿主最帅，很快就能领赏'],
    happy: ['喵呜！赏金完美落袋，奖励小星星', '连胜起飞！不愧是本喵挑的宿主'],
    sad: ['蹭蹭宿主，下一条双倍赚回来']
  },
  coin: {
    idle: ['琉璃玄龟凌空而来，稳稳攒下大身家', '日拱一卒，这条赏金稳如泰山', '玄光护体，开始今日的积累吧'],
    focus: ['稳扎稳打，每一秒都在沉淀财富', '气定神闲，坚持到倒计时归零'],
    happy: ['玄光大盛！赏金稳稳入府库', '厚积薄发，身家又上一层楼'],
    sad: ['行稳致远，下一局从容赢回来']
  },
  butterfly: {
    idle: ['星尘轻落，新任务翩然而至', '跟随蝶翼的指引，轻松拿下这一局', '灵感已就位，开始今日的高光时刻'],
    focus: ['蝶翼轻振，为你守住这份专注', '沉浸其中，时间会给你最好的回馈'],
    happy: ['星尘漫舞！赏金如约而至', '优雅拿捏，下一段旅程已开启'],
    sad: ['轻拂微风，下一刻重新起飞']
  },
  butterfly_dress: {
    idle: ['纱裙轻扬，新任务随星风飘来啦', '霓裳蝶翼为你引路，轻松拿下这一单', '轻纱漫舞，开启今日的高光时刻'],
    focus: ['裙裾轻曳，安安静静为你守护倒计时', '沉浸当下，美好赏金马上就来'],
    happy: ['花瓣与星尘齐飞！赏金优雅落袋', '飘逸拿捏，下一段星途继续发光'],
    sad: ['轻拂裙纱，下一刻优雅重飞']
  },
  clock: {
    idle: ['极光彩翼轻展，新任务已降临', '流光星尘为你引路，快拿下这一单', '月蛾翩跹落座，一起把赏金收入囊中'],
    focus: ['彩翼微光守护，安心沉浸在当下', '时光静好，胜利就在倒计时尽头'],
    happy: ['极光流转！漂亮的一笔赏金到账', '优雅满分，下一段星途已开启'],
    sad: ['轻挥彩翼，下一刻重新起飞']
  }
};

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
  if (!spirit) return null;
  return (
    <SpriteRunnerPet
      spirit={spirit}
      mood={mood}
      dispatchKey={dispatchKey}
      isPreview={isPreview}
      celebrating={celebrating}
      onTap={onTap}
    />
  );
}
