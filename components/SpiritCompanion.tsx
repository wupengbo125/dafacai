'use client';

import { useEffect, useState } from 'react';
import { getSpiritOption, type SpiritKey } from '@/lib/host-data';

export type CompanionMood = 'idle' | 'focus' | 'happy' | 'sad';

interface SpiritAvatarProps {
  spirit: SpiritKey;
  mood?: CompanionMood;
  size?: number;
  className?: string;
  animated?: boolean;
}

export function SpiritAvatar({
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

const DISPATCH_LINES: Record<SpiritKey, { idle: string[]; focus: string[]; happy: string[]; sad: string[] }> = {
  fox: {
    idle: ['宿主，这条指令我亲自盯着你做', '快开始吧，做完赏金立马到账', '摇摇尾巴，今天也要稳住身家'],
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
  onTap
}: {
  spirit: SpiritKey | null;
  mood: CompanionMood;
  dispatchKey?: string | number;
  isPreview?: boolean;
  onTap?: (msg: string) => void;
}) {
  const [hop, setHop] = useState(false);
  const [lineIdx, setLineIdx] = useState(0);
  const [spot, setSpot] = useState<PerchSpot>('left');

  // 新任务派发时，立刻跃回任务卡片左上角派发
  useEffect(() => {
    if (!spirit) return;
    setSpot('left');
    setHop(true);
    setLineIdx((n) => n + 1);
    const t = window.setTimeout(() => setHop(false), 520);
    return () => window.clearTimeout(t);
  }, [spirit, dispatchKey]);

  // 自主巡游：每隔 8 秒在卡片左上 / 右上 / 顶部之间轻盈跳动换位，不再死定在一处
  useEffect(() => {
    if (!spirit) return;
    const order: PerchSpot[] = ['left', 'right', 'center'];
    const id = window.setInterval(() => {
      setSpot((prev) => {
        const next = order[(order.indexOf(prev) + 1) % order.length];
        return next;
      });
      setHop(true);
      window.setTimeout(() => setHop(false), 520);
    }, 8500);
    return () => window.clearInterval(id);
  }, [spirit]);

  if (!spirit) return null;

  const opt = getSpiritOption(spirit);
  const pool = DISPATCH_LINES[spirit][mood] || DISPATCH_LINES[spirit].idle;
  const bubbleText = isPreview
    ? `预览「${opt.label}」· 我会在任务卡上自由跳动并给你派发任务`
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
      }`}
    >
      <button
        type="button"
        onClick={handleClick}
        title={opt.label}
        aria-label={`${opt.label}：${bubbleText}`}
        className={`spirit-perch-actor focus:outline-none ${hop ? 'spirit-perch-hop' : ''}`}
      >
        <div className={`transition-transform duration-500 ${isRight ? '-scale-x-100' : ''}`}>
          <SpiritAvatar spirit={spirit} mood={mood} size={86} />
        </div>
      </button>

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
    </div>
  );
}
