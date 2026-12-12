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
  clock: 'rgba(232, 196, 124, 0.60)'
};

const LEGACY_MYTHICAL_KEYS = new Set<SpiritKey>(['fox', 'crane', 'phoenix', 'dragon']);


export type SpiritRenderMode = 'vector' | 'hd' | 'sprite';
const SPIRIT_MODE_KEY = 'dafacai_spirit_render_mode_v2';

export function getSpiritRenderMode(): SpiritRenderMode {
  return 'sprite';
}

export function setSpiritRenderMode(mode: SpiritRenderMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SPIRIT_MODE_KEY, mode);
    window.dispatchEvent(new CustomEvent('dafacai:spirit-mode', { detail: mode }));
  } catch {
    // ignore
  }
}

export function useSpiritRenderMode(): [SpiritRenderMode, (m: SpiritRenderMode) => void] {
  const [mode, setMode] = useState<SpiritRenderMode>(() => getSpiritRenderMode());
  useEffect(() => {
    setMode(getSpiritRenderMode());
    const handler = (e: Event) => {
      const ce = e as CustomEvent<SpiritRenderMode>;
      const v = ce.detail;
      setMode(v === 'vector' || v === 'hd' || v === 'sprite' ? v : 'sprite');
    };
    window.addEventListener('dafacai:spirit-mode', handler);
    return () => window.removeEventListener('dafacai:spirit-mode', handler);
  }, []);
  const update = (m: SpiritRenderMode) => {
    setMode(m);
    setSpiritRenderMode(m);
  };
  return [mode, update];
}

/**
 * 真实多动作序列帧灵兽引擎（4 只灵兽独立 4x3 精灵图 + 16~17fps 高帧率 + 陆行奔跑 / 空中飞降双物理状态机）
 */
const FLYING_SPIRITS = new Set<SpiritKey>([
  'crane',
  'phoenix',
  'dragon',
  'butterfly',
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
      s.flightDuration = 1.25;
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
        s.frameAcc += dt * 12; // 12 fps 欢呼跃起
        s.jumpProgress += dt * 2.2;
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

          // 高帧率振翅：爬升/俯冲 17fps，临近落地稍缓 12fps
          const wingFps = u > 0.78 ? 12.5 : 17;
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
          const speed = dist < 26 ? 92 : 138;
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
            s.frameAcc += dt * 16; // 16 fps 丝滑迈腿奔跑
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
        s.frame = seq[Math.floor(s.stateTimer * 2.1) % seq.length];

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
            s.flightDuration = 1.15 + Math.random() * 0.45;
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

function VectorSpiritSvg({
  spirit,
  mood = 'idle',
  size = 84,
  className = '',
  animated = true
}: SpiritAvatarProps) {
  const uid = `sp-${spirit}-${size}`;
  const isHappy = mood === 'happy';
  const isSad = mood === 'sad';
  const isFocus = mood === 'focus';
  const anim = animated ? 'spirit-live' : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      className={`${anim} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="54%" r="48%">
          <stop offset="0%" stopColor="var(--primary-bright)" stopOpacity="0.32" />
          <stop offset="68%" stopColor="var(--primary)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-fur`} x1="20%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#FAF9F6" />
          <stop offset="60%" stopColor="#E6E9EC" />
          <stop offset="100%" stopColor="#C4CED6" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F3E5C2" />
          <stop offset="55%" stopColor="#C8AD72" />
          <stop offset="100%" stopColor="#947B46" />
        </linearGradient>
        <linearGradient id={`${uid}-phoenix`} x1="15%" y1="10%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#D7ECE8" />
          <stop offset="50%" stopColor="#7BAFA8" />
          <stop offset="100%" stopColor="#587C94" />
        </linearGradient>
        <linearGradient id={`${uid}-dragon`} x1="15%" y1="15%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#E9E4F2" />
          <stop offset="48%" stopColor="#A9B5D4" />
          <stop offset="100%" stopColor="#7781A8" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="64" r="46" fill={`url(#${uid}-glow)`} className="spirit-aura-pulse" />

      {/* 九尾白狐：多尾独立摇曳 + 灵耳抖动 + 呼吸 + 眨眼 + 前爪趴边 */}
      {spirit === 'fox' && (
        <g className="spirit-body-breath">
          <g className="spirit-tail-a">
            <path d="M72 86 C98 88, 110 62, 98 42 C92 56, 86 64, 74 72Z" fill={`url(#${uid}-fur)`} opacity="0.94" />
          </g>
          <g className="spirit-tail-b">
            <path d="M76 92 C104 94, 112 76, 104 60 C98 70, 90 76, 76 82Z" fill="#D8E2E8" opacity="0.88" />
          </g>
          <g className="spirit-tail-c">
            <path d="M46 86 C22 88, 12 66, 22 48 C28 60, 36 66, 46 74Z" fill={`url(#${uid}-fur)`} opacity="0.9" />
          </g>

          <ellipse cx="60" cy="84" rx="22" ry="18" fill={`url(#${uid}-fur)`} />
          <path d="M47 72 Q60 82 73 72 Q66 88 60 89 Q54 88 47 72Z" fill="#FFFFFF" />

          {/* 头部（独立微歪头） */}
          <g className="spirit-head-tilt">
            <g className="spirit-ear-l">
              <path d="M42 48 L34 19 L54 38Z" fill={`url(#${uid}-fur)`} />
              <path d="M43 43 L38 26 L50 38Z" fill="#D9A7B0" opacity="0.78" />
            </g>
            <g className="spirit-ear-r">
              <path d="M78 48 L86 19 L66 38Z" fill={`url(#${uid}-fur)`} />
              <path d="M77 43 L82 26 L70 38Z" fill="#D9A7B0" opacity="0.78" />
            </g>
            <path d="M39 53 C39 39, 81 39, 81 53 C81 66, 68 74, 60 74 C52 74, 39 66, 39 53Z" fill={`url(#${uid}-fur)`} />
            <path d="M60 44 L62.8 48.8 L60 51.4 L57.2 48.8Z" fill="#C97B8B" />

            <g className="spirit-eye-blink">
              {isFocus ? (
                <>
                  <path d="M46 56 Q51 58.5 55 56" stroke="#2D3748" strokeWidth="1.9" strokeLinecap="round" />
                  <path d="M65 56 Q69 58.5 74 56" stroke="#2D3748" strokeWidth="1.9" strokeLinecap="round" />
                </>
              ) : isHappy ? (
                <>
                  <path d="M46 56 Q51 51.5 55 56" stroke="#2D3748" strokeWidth="2" strokeLinecap="round" />
                  <path d="M65 56 Q69 51.5 74 56" stroke="#2D3748" strokeWidth="2" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <path d="M46 55 Q51 52 55 56 Q51 58.5 46 55Z" fill="#2A3447" />
                  <circle cx="50.2" cy="54.7" r="1" fill="#A8E6DC" />
                  <path d="M74 55 Q69 52 65 56 Q69 58.5 74 55Z" fill="#2A3447" />
                  <circle cx="69.8" cy="54.7" r="1" fill="#A8E6DC" />
                </>
              )}
            </g>
            <circle cx="60" cy="62" r="1.6" fill="#C98A96" />
            {isSad ? (
              <path d="M56.5 67 Q60 64.2 63.5 67" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" />
            ) : (
              <path d="M56.5 64.8 Q60 67.4 63.5 64.8" stroke="#B87A88" strokeWidth="1.5" strokeLinecap="round" />
            )}
          </g>

          {/* 趴在卡片边缘的小前爪 */}
          <ellipse cx="47" cy="99" rx="6.5" ry="4.2" fill="#FAF9F6" stroke="#C4CED6" strokeWidth="1" />
          <ellipse cx="73" cy="99" rx="6.5" ry="4.2" fill="#FAF9F6" stroke="#C4CED6" strokeWidth="1" />
        </g>
      )}

      {/* 云岫仙鹤：双翼独立轻扇 + 仙颈优雅点头 + 祥云微浮 */}
      {spirit === 'crane' && (
        <g className="spirit-body-breath">
          <g className="spirit-wing-l">
            <path d="M44 68 C20 56, 12 38, 24 31 C33 43, 40 50, 48 58Z" fill={`url(#${uid}-fur)`} />
            <path d="M24 31 C19 39, 22 49, 32 57" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          </g>
          <g className="spirit-wing-r">
            <path d="M76 68 C100 56, 108 38, 96 31 C87 43, 80 50, 72 58Z" fill={`url(#${uid}-fur)`} />
            <path d="M96 31 C101 39, 98 49, 88 57" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          </g>

          <ellipse cx="60" cy="78" rx="19" ry="19" fill={`url(#${uid}-fur)`} />
          <path d="M49 90 Q60 102 71 90 Q64 95 60 95 Q56 95 49 90Z" fill="#334155" opacity="0.82" />

          <g className="spirit-head-tilt">
            <path d="M55 62 C54 47, 56 37, 60 34 C64 37, 66 47, 65 62Z" fill={`url(#${uid}-fur)`} />
            <circle cx="60" cy="35" r="11.5" fill={`url(#${uid}-fur)`} />
            <ellipse cx="60" cy="26" rx="5.4" ry="3.2" fill="#C96A76" />
            <path d="M68 34 L84 37 L68 40Z" fill={`url(#${uid}-gold)`} />
            <g className="spirit-eye-blink">
              {isFocus ? (
                <path d="M58 35 Q61 37 64 35" stroke="#243040" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <>
                  <circle cx="62" cy="34.8" r="2.1" fill="#1F2937" />
                  <circle cx="61.4" cy="34.1" r="0.8" fill="#FFFFFF" />
                </>
              )}
            </g>
          </g>
          <path d="M36 99 Q48 92 60 97 Q72 92 84 99" stroke="#DCE8EE" strokeWidth="3.4" strokeLinecap="round" opacity="0.82" />
        </g>
      )}

      {/* 碧霄青鸾：尾羽舒展 + 双翼轻振 + 金冠闪耀 */}
      {spirit === 'phoenix' && (
        <g className="spirit-body-breath">
          <g className="spirit-tail-a">
            <path d="M46 78 C22 90, 14 72, 22 52 C29 65, 37 70, 48 70Z" fill={`url(#${uid}-phoenix)`} opacity="0.86" />
          </g>
          <g className="spirit-tail-b">
            <path d="M74 78 C98 90, 106 72, 98 52 C91 65, 83 70, 72 70Z" fill={`url(#${uid}-phoenix)`} opacity="0.86" />
          </g>
          <g className="spirit-wing-l">
            <path d="M46 64 C20 49, 16 30, 31 28 C38 41, 44 49, 52 56Z" fill={`url(#${uid}-phoenix)`} />
          </g>
          <g className="spirit-wing-r">
            <path d="M74 64 C100 49, 104 30, 89 28 C82 41, 76 49, 68 56Z" fill={`url(#${uid}-phoenix)`} />
          </g>

          <ellipse cx="60" cy="76" rx="18" ry="18" fill={`url(#${uid}-phoenix)`} />
          <ellipse cx="60" cy="78" rx="10" ry="12" fill="#E9F5F2" opacity="0.72" />

          <g className="spirit-head-tilt">
            <circle cx="60" cy="46" r="13.5" fill={`url(#${uid}-phoenix)`} />
            <path d="M60 33 L55.5 18 L60 26 L64.5 18 L60 33Z" fill={`url(#${uid}-gold)`} />
            <circle cx="55.5" cy="17.5" r="2.2" fill="#F5E8C4" />
            <circle cx="64.5" cy="17.5" r="2.2" fill="#F5E8C4" />
            <path d="M57 50 L60 56.5 L63 50Z" fill={`url(#${uid}-gold)`} />
            <g className="spirit-eye-blink">
              {isFocus ? (
                <>
                  <path d="M51 45 Q54 47.2 57 45" stroke="#1E2F36" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M63 45 Q66 47.2 69 45" stroke="#1E2F36" strokeWidth="1.8" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="54" cy="45" r="2.3" fill="#1E2F36" />
                  <circle cx="53.4" cy="44.3" r="0.85" fill="#F7EED2" />
                  <circle cx="66" cy="45" r="2.3" fill="#1E2F36" />
                  <circle cx="65.4" cy="44.3" r="0.85" fill="#F7EED2" />
                </>
              )}
            </g>
          </g>
        </g>
      )}

      {/* 星渊应龙：龙身盘游 + 龙须飘动 + 额珠微光 */}
      {spirit === 'dragon' && (
        <g className="spirit-body-breath">
          <g className="spirit-tail-a">
            <path
              d="M32 90 C18 78, 24 58, 42 58 C54 58, 56 76, 68 79 C86 82, 96 64, 88 50"
              stroke={`url(#${uid}-dragon)`}
              strokeWidth="12.5"
              strokeLinecap="round"
            />
            <path
              d="M32 90 C18 78, 24 58, 42 58 C54 58, 56 76, 68 79 C86 82, 96 64, 88 50"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.45"
            />
          </g>

          <g className="spirit-head-tilt">
            <path d="M49 38 L40 18 M45 28 L38 26.5" stroke={`url(#${uid}-gold)`} strokeWidth="2.9" strokeLinecap="round" />
            <path d="M71 38 L80 18 M75 28 L82 26.5" stroke={`url(#${uid}-gold)`} strokeWidth="2.9" strokeLinecap="round" />
            <ellipse cx="60" cy="48" rx="18" ry="14.5" fill={`url(#${uid}-dragon)`} />
            <g className="spirit-wing-l">
              <path d="M43 52 C32 54, 27 63, 21 60" stroke={`url(#${uid}-gold)`} strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <g className="spirit-wing-r">
              <path d="M77 52 C88 54, 93 63, 99 60" stroke={`url(#${uid}-gold)`} strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <g className="spirit-eye-blink">
              {isFocus ? (
                <>
                  <path d="M49 47 Q52.5 49.2 56 47" stroke="#1D2742" strokeWidth="1.9" strokeLinecap="round" />
                  <path d="M64 47 Q67.5 49.2 71 47" stroke="#1D2742" strokeWidth="1.9" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="52.5" cy="47" r="2.5" fill="#1D2742" />
                  <circle cx="51.9" cy="46.2" r="0.95" fill="#F5E6BC" />
                  <circle cx="67.5" cy="47" r="2.5" fill="#1D2742" />
                  <circle cx="66.9" cy="46.2" r="0.95" fill="#F5E6BC" />
                </>
              )}
            </g>
            <circle cx="60" cy="39" r="3.2" fill={`url(#${uid}-gold)`} />
          </g>
        </g>
      )}
    </svg>
  );
}


export function SpiritAvatar({
  spirit,
  mood = 'idle',
  size = 96,
  className = '',
  animated = true,
  renderMode
}: SpiritAvatarProps & { renderMode?: SpiritRenderMode }) {
  const [savedMode] = useSpiritRenderMode();
  const activeMode = renderMode ?? savedMode;

  if (activeMode === 'sprite' || !LEGACY_MYTHICAL_KEYS.has(spirit)) {
    return <SpriteFrameBox spirit={spirit} row={mood === 'happy' ? 2 : 1} col={0} size={size} facing={1} />;
  }

  if (activeMode === 'vector') {
    return (
      <VectorSpiritSvg
        spirit={spirit}
        mood={mood}
        size={size}
        className={className}
        animated={animated}
      />
    );
  }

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
  clock: {
    idle: ['极光彩翼轻展，新任务已降临', '流光星尘为你引路，快拿下这一单', '月蛾翩跹落座，一起把赏金收入囊中'],
    focus: ['彩翼微光守护，安心沉浸在当下', '时光静好，胜利就在倒计时尽头'],
    happy: ['极光流转！漂亮的一笔赏金到账', '优雅满分，下一段星途已开启'],
    sad: ['轻挥彩翼，下一刻重新起飞']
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

  const [renderMode] = useSpiritRenderMode();

  if (!spirit) return null;

  if (renderMode === 'sprite' || !LEGACY_MYTHICAL_KEYS.has(spirit)) {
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
