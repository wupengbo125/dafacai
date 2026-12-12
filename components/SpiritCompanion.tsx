'use client';

import { useState } from 'react';
import { getSpiritOption, type SpiritKey } from '@/lib/host-data';

export type CompanionMood = 'idle' | 'focus' | 'happy' | 'sad';

interface SpiritAvatarProps {
  spirit: SpiritKey;
  mood?: CompanionMood;
  size?: number;
  className?: string;
}

export function SpiritAvatar({
  spirit,
  mood = 'idle',
  size = 56,
  className = ''
}: SpiritAvatarProps) {
  const uid = `sp-${spirit}-${size}`;
  const isHappy = mood === 'happy';
  const isSad = mood === 'sad';
  const isFocus = mood === 'focus';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="52%" r="48%">
          <stop offset="0%" stopColor="var(--primary-bright)" stopOpacity="0.38" />
          <stop offset="70%" stopColor="var(--primary)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-fur`} x1="25%" y1="15%" x2="80%" y2="90%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#EBF5F8" />
          <stop offset="100%" stopColor="#C8E0EC" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF5D4" />
          <stop offset="55%" stopColor="#F0CF85" />
          <stop offset="100%" stopColor="#C49438" />
        </linearGradient>
        <linearGradient id={`${uid}-phoenix`} x1="15%" y1="10%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#D6FFF7" />
          <stop offset="50%" stopColor="#65D6CB" />
          <stop offset="100%" stopColor="#4F86D8" />
        </linearGradient>
        <linearGradient id={`${uid}-dragon`} x1="15%" y1="15%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#F5F0FF" />
          <stop offset="48%" stopColor="#A6D8FF" />
          <stop offset="100%" stopColor="#7690F5" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="64" r="46" fill={`url(#${uid}-glow)`} />

      {spirit === 'fox' && (
        <g>
          <path d="M74 84 C96 86, 106 64, 96 48 C92 58, 86 64, 76 70Z" fill={`url(#${uid}-fur)`} opacity="0.94" />
          <path d="M78 88 C102 90, 108 74, 102 62 C96 70, 88 74, 78 78Z" fill="#DCEFF5" opacity="0.88" />
          <path d="M46 84 C26 86, 16 68, 24 54 C30 64, 36 68, 46 72Z" fill={`url(#${uid}-fur)`} opacity="0.9" />
          <ellipse cx="60" cy="81" rx="20" ry="17" fill={`url(#${uid}-fur)`} />
          <path d="M48 70 Q60 79 72 70 Q66 84 60 85 Q54 84 48 70Z" fill="#FFFFFF" />
          <path d="M42 48 L36 22 L54 38Z" fill={`url(#${uid}-fur)`} />
          <path d="M43 43 L40 28 L50 38Z" fill="#F6B8C8" opacity="0.72" />
          <path d="M78 48 L84 22 L66 38Z" fill={`url(#${uid}-fur)`} />
          <path d="M77 43 L80 28 L70 38Z" fill="#F6B8C8" opacity="0.72" />
          <path d="M40 53 C40 40, 80 40, 80 53 C80 65, 68 72, 60 72 C52 72, 40 65, 40 53Z" fill={`url(#${uid}-fur)`} />
          <path d="M60 44 L62.5 48.5 L60 51 L57.5 48.5Z" fill="#F4728A" />
          {isFocus ? (
            <>
              <path d="M47 56 Q51 58 55 56" stroke="#2D3748" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M65 56 Q69 58 73 56" stroke="#2D3748" strokeWidth="1.8" strokeLinecap="round" />
            </>
          ) : isHappy ? (
            <>
              <path d="M47 56 Q51 52 55 56" stroke="#2D3748" strokeWidth="1.9" strokeLinecap="round" />
              <path d="M65 56 Q69 52 73 56" stroke="#2D3748" strokeWidth="1.9" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M47 55 Q51.5 52.5 55 56 Q51.5 58 47 55Z" fill="#2A3447" />
              <circle cx="50.5" cy="54.8" r="0.9" fill="#9DF3E8" />
              <path d="M73 55 Q68.5 52.5 65 56 Q68.5 58 73 55Z" fill="#2A3447" />
              <circle cx="69.5" cy="54.8" r="0.9" fill="#9DF3E8" />
            </>
          )}
          <circle cx="60" cy="61.5" r="1.5" fill="#E88B9C" />
          {isSad ? (
            <path d="M57 66 Q60 63.8 63 66" stroke="#6B7280" strokeWidth="1.4" strokeLinecap="round" />
          ) : (
            <path d="M57 64.2 Q60 66.4 63 64.2" stroke="#D97B93" strokeWidth="1.4" strokeLinecap="round" />
          )}
        </g>
      )}

      {spirit === 'crane' && (
        <g>
          <path d="M44 68 C24 58, 16 42, 26 36 C34 46, 40 52, 48 58Z" fill={`url(#${uid}-fur)`} />
          <path d="M26 36 C21 43, 24 52, 33 58" stroke="#263142" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          <path d="M76 68 C96 58, 104 42, 94 36 C86 46, 80 52, 72 58Z" fill={`url(#${uid}-fur)`} />
          <path d="M94 36 C99 43, 96 52, 87 58" stroke="#263142" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          <ellipse cx="60" cy="76" rx="18" ry="19" fill={`url(#${uid}-fur)`} />
          <path d="M50 88 Q60 100 70 88 Q64 93 60 93 Q56 93 50 88Z" fill="#263142" opacity="0.82" />
          <path d="M55 62 C54 48, 56 38, 60 35 C64 38, 66 48, 65 62Z" fill={`url(#${uid}-fur)`} />
          <circle cx="60" cy="36" r="11" fill={`url(#${uid}-fur)`} />
          <ellipse cx="60" cy="27.5" rx="5.2" ry="3.2" fill="#E85A6B" />
          <path d="M68 35 L82 37.5 L68 40Z" fill={`url(#${uid}-gold)`} />
          {isFocus ? (
            <path d="M58 36 Q61 37.8 64 36" stroke="#243040" strokeWidth="1.7" strokeLinecap="round" />
          ) : (
            <>
              <circle cx="62" cy="35.5" r="2" fill="#1F2937" />
              <circle cx="61.5" cy="34.9" r="0.7" fill="#FFFFFF" />
            </>
          )}
          <path d="M40 94 Q50 88 60 93 Q70 88 80 94" stroke="#E2F4FA" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
        </g>
      )}

      {spirit === 'phoenix' && (
        <g>
          <path d="M46 78 C24 88, 18 72, 24 54 C30 66, 38 70, 48 70Z" fill={`url(#${uid}-phoenix)`} opacity="0.88" />
          <path d="M74 78 C96 88, 102 72, 96 54 C90 66, 82 70, 72 70Z" fill={`url(#${uid}-phoenix)`} opacity="0.88" />
          <path d="M46 64 C22 50, 18 32, 32 30 C38 42, 44 50, 52 56Z" fill={`url(#${uid}-phoenix)`} />
          <path d="M74 64 C98 50, 102 32, 88 30 C82 42, 76 50, 68 56Z" fill={`url(#${uid}-phoenix)`} />
          <ellipse cx="60" cy="74" rx="17" ry="18" fill={`url(#${uid}-phoenix)`} />
          <ellipse cx="60" cy="76" rx="10" ry="12" fill="#E8FFF9" opacity="0.72" />
          <circle cx="60" cy="46" r="13" fill={`url(#${uid}-phoenix)`} />
          <path d="M60 33 L56 20 L60 27 L64 20 L60 33Z" fill={`url(#${uid}-gold)`} />
          <circle cx="56" cy="19.5" r="2" fill="#FFF3C4" />
          <circle cx="64" cy="19.5" r="2" fill="#FFF3C4" />
          <path d="M57 50 L60 56 L63 50Z" fill={`url(#${uid}-gold)`} />
          {isFocus ? (
            <>
              <path d="M51 45 Q54 47 57 45" stroke="#16323B" strokeWidth="1.7" strokeLinecap="round" />
              <path d="M63 45 Q66 47 69 45" stroke="#16323B" strokeWidth="1.7" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="54" cy="45" r="2.2" fill="#16323B" />
              <circle cx="53.4" cy="44.3" r="0.8" fill="#FFF7D6" />
              <circle cx="66" cy="45" r="2.2" fill="#16323B" />
              <circle cx="65.4" cy="44.3" r="0.8" fill="#FFF7D6" />
            </>
          )}
        </g>
      )}

      {spirit === 'dragon' && (
        <g>
          <path
            d="M34 86 C22 76, 26 58, 42 58 C54 58, 56 76, 68 78 C84 80, 94 64, 86 52"
            stroke={`url(#${uid}-dragon)`}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M34 86 C22 76, 26 58, 42 58 C54 58, 56 76, 68 78 C84 80, 94 64, 86 52"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.48"
          />
          <path d="M50 38 L42 20 M46 28 L39 27" stroke={`url(#${uid}-gold)`} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M70 38 L78 20 M74 28 L81 27" stroke={`url(#${uid}-gold)`} strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="60" cy="48" rx="17" ry="14" fill={`url(#${uid}-dragon)`} />
          <path d="M44 52 C34 54, 30 62, 24 60" stroke={`url(#${uid}-gold)`} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M76 52 C86 54, 90 62, 96 60" stroke={`url(#${uid}-gold)`} strokeWidth="1.6" strokeLinecap="round" />
          {isFocus ? (
            <>
              <path d="M49 47 Q52.5 49 56 47" stroke="#1D2742" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M64 47 Q67.5 49 71 47" stroke="#1D2742" strokeWidth="1.8" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="52.5" cy="47" r="2.4" fill="#1D2742" />
              <circle cx="51.9" cy="46.2" r="0.9" fill="#FFF1B8" />
              <circle cx="67.5" cy="47" r="2.4" fill="#1D2742" />
              <circle cx="66.9" cy="46.2" r="0.9" fill="#FFF1B8" />
            </>
          )}
          <circle cx="60" cy="39" r="3" fill={`url(#${uid}-gold)`} />
        </g>
      )}
    </svg>
  );
}

const TAP_QUOTES: Record<SpiritKey, string[]> = {
  fox: ['九尾白狐摇了摇尾巴', '守住 ¥8千，我会一直陪着你'],
  crane: ['云岫仙鹤轻展双翼', '步履从容，财气自来'],
  phoenix: ['碧霄青鸾清鸣一声', '八十万气象，稳步向前'],
  dragon: ['星渊应龙盘云而行', '八百万风云际会']
};

export function RoamingCompanion({
  spirit,
  mood,
  isPreview = false,
  onTap
}: {
  spirit: SpiritKey | null;
  mood: CompanionMood;
  isPreview?: boolean;
  onTap?: (msg: string) => void;
}) {
  const [hop, setHop] = useState(false);

  if (!spirit) return null;

  const opt = getSpiritOption(spirit);

  const handleClick = () => {
    setHop(true);
    window.setTimeout(() => setHop(false), 420);
    if (onTap) {
      const lines = TAP_QUOTES[spirit];
      const msg = isPreview
        ? `正在预览「${opt.label}」`
        : lines[Math.floor(Math.random() * lines.length)];
      onTap(msg);
    }
  };

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 w-full max-w-[460px] px-4 pointer-events-none ${
        isPreview ? 'z-[60]' : 'z-[45]'
      }`}
      style={{ bottom: 'calc(66px + env(safe-area-inset-bottom, 0px))' }}
      aria-hidden={!onTap}
    >
      <div className="relative h-[58px] w-full overflow-visible">
        <div className="spirit-roam-track">
          <button
            type="button"
            onClick={handleClick}
            title={opt.label}
            aria-label={opt.label}
            className={`pointer-events-auto spirit-roam-actor focus:outline-none ${
              hop ? 'scale-115 -translate-y-2.5' : ''
            } transition-transform duration-200`}
          >
            <span className="spirit-roam-bob block">
              <SpiritAvatar spirit={spirit} mood={mood} size={54} />
            </span>
          </button>
          <span className="spirit-roam-shadow" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
