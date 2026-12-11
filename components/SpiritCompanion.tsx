'use client';

import { useState } from 'react';
import {
  ACCESSORY_OPTIONS,
  SPIRIT_OPTIONS,
  formatCompactAmount,
  getSpiritOption,
  isSpiritUnlocked,
  type AccessorySlot,
  type CompanionState,
  type SpiritKey
} from '@/lib/host-data';
import { IconClose, IconLock, IconSparkle } from '@/components/Icons';

export type CompanionMood = 'idle' | 'focus' | 'happy' | 'sad';

interface SpiritAvatarProps {
  spirit: SpiritKey;
  equipped: CompanionState['equipped'];
  mood?: CompanionMood;
  size?: number;
  className?: string;
}

export function SpiritAvatar({
  spirit,
  equipped,
  mood = 'idle',
  size = 128,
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
        <radialGradient id={`${uid}-glow`} cx="50%" cy="48%" r="50%">
          <stop offset="0%" stopColor="var(--primary-bright)" stopOpacity="0.34" />
          <stop offset="68%" stopColor="var(--primary)" stopOpacity="0.08" />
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
        <linearGradient id={`${uid}-jade`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E4FFF9" />
          <stop offset="50%" stopColor="#7CE4D4" />
          <stop offset="100%" stopColor="#3B9B91" />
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

      {/* 底层柔和灵光 */}
      <circle cx="60" cy="62" r="48" fill={`url(#${uid}-glow)`} />

      {/* 1. 光效槽位（Aura） */}
      {equipped.aura === 'aura_petal' && (
        <g opacity="0.9">
          <path d="M24 38 C28 32, 34 36, 28 42 C24 44, 21 41, 24 38Z" fill="#F9C5D5" />
          <path d="M92 34 C97 30, 100 36, 94 40 C90 41, 89 37, 92 34Z" fill="#FDE2EB" />
          <path d="M20 78 C25 73, 30 78, 25 83 C21 84, 18 81, 20 78Z" fill="#F9C5D5" />
          <path d="M94 80 C99 76, 103 81, 97 86 C93 87, 91 83, 94 80Z" fill="#F5B2C8" />
        </g>
      )}
      {equipped.aura === 'aura_jade' && (
        <g stroke={`url(#${uid}-jade)`} strokeWidth="1.2" opacity="0.82">
          <circle cx="60" cy="64" r="44" strokeDasharray="5 4" />
          <circle cx="60" cy="64" r="36" opacity="0.55" />
          <polygon points="60,20 98,86 22,86" opacity="0.32" />
        </g>
      )}
      {equipped.aura === 'aura_star' && (
        <g opacity="0.9">
          <ellipse
            cx="60"
            cy="64"
            rx="47"
            ry="20"
            transform="rotate(-22 60 64)"
            stroke={`url(#${uid}-gold)`}
            strokeWidth="1.3"
            opacity="0.72"
          />
          <ellipse
            cx="60"
            cy="64"
            rx="46"
            ry="18"
            transform="rotate(24 60 64)"
            stroke="#A8E6FF"
            strokeWidth="1.1"
            opacity="0.58"
          />
          <circle cx="22" cy="46" r="2.2" fill="#FFF3C9" />
          <circle cx="99" cy="48" r="2" fill="#B8EEFF" />
          <circle cx="95" cy="82" r="2.4" fill="#FFF3C9" />
        </g>
      )}
      {equipped.aura === 'aura_lotus' && (
        <g opacity="0.92">
          <path
            d="M24 92 Q42 78 60 94 Q78 78 96 92 Q78 106 60 102 Q42 106 24 92Z"
            fill={`url(#${uid}-gold)`}
            opacity="0.34"
          />
          <path
            d="M34 94 Q47 82 60 96 Q73 82 86 94 Q73 105 60 101 Q47 105 34 94Z"
            fill={`url(#${uid}-jade)`}
            opacity="0.48"
          />
          <ellipse cx="60" cy="96" rx="34" ry="7" stroke={`url(#${uid}-gold)`} strokeWidth="1.3" opacity="0.7" />
        </g>
      )}

      {/* 2. 灵兽主体 */}
      {spirit === 'rabbit' && (
        <g>
          {/* 长耳 */}
          <ellipse cx="47" cy="30" rx="6.5" ry="18" transform="rotate(-12 47 30)" fill={`url(#${uid}-fur)`} />
          <ellipse cx="47" cy="31" rx="3" ry="11" transform="rotate(-12 47 31)" fill="#F7C7D4" opacity="0.75" />
          <ellipse cx="73" cy="30" rx="6.5" ry="18" transform="rotate(12 73 30)" fill={`url(#${uid}-fur)`} />
          <ellipse cx="73" cy="31" rx="3" ry="11" transform="rotate(12 73 31)" fill="#F7C7D4" opacity="0.75" />
          {/* 身体与尾巴 */}
          <circle cx="82" cy="84" r="8" fill="#FFFFFF" opacity="0.92" />
          <ellipse cx="60" cy="80" rx="22" ry="18" fill={`url(#${uid}-fur)`} />
          {/* 头 */}
          <circle cx="60" cy="56" r="20" fill={`url(#${uid}-fur)`} />
          {/* 眉间月牙印 */}
          <path d="M57.5 45.5 A3.2 3.2 0 1 0 62.5 45.5 A2.5 2.5 0 1 1 57.5 45.5Z" fill={`url(#${uid}-gold)`} />
          {/* 眼睛与表情 */}
          {isFocus ? (
            <>
              <path d="M49 56 Q52 58 55 56" stroke="#2D3748" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M65 56 Q68 58 71 56" stroke="#2D3748" strokeWidth="1.8" strokeLinecap="round" />
            </>
          ) : isHappy ? (
            <>
              <path d="M49 56 Q52 52 55 56" stroke="#2D3748" strokeWidth="1.9" strokeLinecap="round" />
              <path d="M65 56 Q68 52 71 56" stroke="#2D3748" strokeWidth="1.9" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="52" cy="56" r="2.7" fill="#2B3242" />
              <circle cx="51.2" cy="55" r="0.9" fill="#FFFFFF" />
              <circle cx="68" cy="56" r="2.7" fill="#2B3242" />
              <circle cx="67.2" cy="55" r="0.9" fill="#FFFFFF" />
            </>
          )}
          <ellipse cx="46.5" cy="60.5" rx="3" ry="1.6" fill="#F4A8BC" opacity="0.55" />
          <ellipse cx="73.5" cy="60.5" rx="3" ry="1.6" fill="#F4A8BC" opacity="0.55" />
          {isSad ? (
            <path d="M57 63 Q60 60.5 63 63" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" />
          ) : (
            <path d="M57.5 61.5 Q60 63.8 62.5 61.5" stroke="#D97B93" strokeWidth="1.5" strokeLinecap="round" />
          )}
        </g>
      )}

      {spirit === 'fox' && (
        <g>
          {/* 多尾流光白狐尾 */}
          <path d="M74 84 C96 86, 106 64, 96 48 C92 58, 86 64, 76 70Z" fill={`url(#${uid}-fur)`} opacity="0.92" />
          <path d="M78 88 C102 90, 108 74, 102 62 C96 70, 88 74, 78 78Z" fill="#DCEFF5" opacity="0.85" />
          <path d="M46 84 C26 86, 16 68, 24 54 C30 64, 36 68, 46 72Z" fill={`url(#${uid}-fur)`} opacity="0.88" />
          {/* 身体与领毛 */}
          <ellipse cx="60" cy="81" rx="20" ry="17" fill={`url(#${uid}-fur)`} />
          <path d="M48 70 Q60 79 72 70 Q66 84 60 85 Q54 84 48 70Z" fill="#FFFFFF" />
          {/* 狐耳 */}
          <path d="M42 48 L36 22 L54 38Z" fill={`url(#${uid}-fur)`} />
          <path d="M43 43 L40 28 L50 38Z" fill="#F6B8C8" opacity="0.72" />
          <path d="M78 48 L84 22 L66 38Z" fill={`url(#${uid}-fur)`} />
          <path d="M77 43 L80 28 L70 38Z" fill="#F6B8C8" opacity="0.72" />
          {/* 狐首 */}
          <path d="M40 53 C40 40, 80 40, 80 53 C80 65, 68 72, 60 72 C52 72, 40 65, 40 53Z" fill={`url(#${uid}-fur)`} />
          {/* 眉心朱砂灵印 */}
          <path d="M60 44 L62.5 48.5 L60 51 L57.5 48.5Z" fill="#F4728A" />
          {/* 狐眼 */}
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
          {/* 展翼 */}
          <path d="M44 68 C24 58, 16 42, 26 36 C34 46, 40 52, 48 58Z" fill={`url(#${uid}-fur)`} />
          <path d="M26 36 C21 43, 24 52, 33 58" stroke="#263142" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          <path d="M76 68 C96 58, 104 42, 94 36 C86 46, 80 52, 72 58Z" fill={`url(#${uid}-fur)`} />
          <path d="M94 36 C99 43, 96 52, 87 58" stroke="#263142" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          {/* 鹤身与尾羽 */}
          <ellipse cx="60" cy="76" rx="18" ry="19" fill={`url(#${uid}-fur)`} />
          <path d="M50 88 Q60 100 70 88 Q64 93 60 93 Q56 93 50 88Z" fill="#263142" opacity="0.82" />
          {/* 修长颈部与鹤首 */}
          <path d="M55 62 C54 48, 56 38, 60 35 C64 38, 66 48, 65 62Z" fill={`url(#${uid}-fur)`} />
          <circle cx="60" cy="36" r="11" fill={`url(#${uid}-fur)`} />
          {/* 丹顶红冠 */}
          <ellipse cx="60" cy="27.5" rx="5.2" ry="3.2" fill="#E85A6B" />
          {/* 尖喙 */}
          <path d="M68 35 L82 37.5 L68 40Z" fill={`url(#${uid}-gold)`} />
          {/* 眼睛 */}
          {isFocus ? (
            <path d="M58 36 Q61 37.8 64 36" stroke="#243040" strokeWidth="1.7" strokeLinecap="round" />
          ) : (
            <>
              <circle cx="62" cy="35.5" r="2" fill="#1F2937" />
              <circle cx="61.5" cy="34.9" r="0.7" fill="#FFFFFF" />
            </>
          )}
          {/* 脚下云气 */}
          <path d="M40 94 Q50 88 60 93 Q70 88 80 94" stroke="#E2F4FA" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
        </g>
      )}

      {spirit === 'phoenix' && (
        <g>
          {/* 流光青鸾尾羽 */}
          <path d="M46 78 C24 88, 18 72, 24 54 C30 66, 38 70, 48 70Z" fill={`url(#${uid}-phoenix)`} opacity="0.88" />
          <path d="M74 78 C96 88, 102 72, 96 54 C90 66, 82 70, 72 70Z" fill={`url(#${uid}-phoenix)`} opacity="0.88" />
          {/* 展翅 */}
          <path d="M46 64 C22 50, 18 32, 32 30 C38 42, 44 50, 52 56Z" fill={`url(#${uid}-phoenix)`} />
          <path d="M74 64 C98 50, 102 32, 88 30 C82 42, 76 50, 68 56Z" fill={`url(#${uid}-phoenix)`} />
          {/* 身体与首 */}
          <ellipse cx="60" cy="74" rx="17" ry="18" fill={`url(#${uid}-phoenix)`} />
          <ellipse cx="60" cy="76" rx="10" ry="12" fill="#E8FFF9" opacity="0.72" />
          <circle cx="60" cy="46" r="13" fill={`url(#${uid}-phoenix)`} />
          {/* 三翎凤冠 */}
          <path d="M60 33 L56 20 L60 27 L64 20 L60 33Z" fill={`url(#${uid}-gold)`} />
          <circle cx="56" cy="19.5" r="2" fill="#FFF3C4" />
          <circle cx="64" cy="19.5" r="2" fill="#FFF3C4" />
          {/* 喙与眼 */}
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
          {/* 盘云龙身 */}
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
          {/* 龙角 */}
          <path d="M50 38 L42 20 M46 28 L39 27" stroke={`url(#${uid}-gold)`} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M70 38 L78 20 M74 28 L81 27" stroke={`url(#${uid}-gold)`} strokeWidth="2.8" strokeLinecap="round" />
          {/* 龙首 */}
          <ellipse cx="60" cy="48" rx="17" ry="14" fill={`url(#${uid}-dragon)`} />
          {/* 龙须 */}
          <path d="M44 52 C34 54, 30 62, 24 60" stroke={`url(#${uid}-gold)`} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M76 52 C86 54, 90 62, 96 60" stroke={`url(#${uid}-gold)`} strokeWidth="1.6" strokeLinecap="round" />
          {/* 龙眼 */}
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
          {/* 额间星珠 */}
          <circle cx="60" cy="39" r="3" fill={`url(#${uid}-gold)`} />
        </g>
      )}

      {/* 3. 头饰槽位（Head） */}
      {equipped.head === 'head_star' && (
        <path
          d="M60 15 L62 21 L68 23 L62 25 L60 31 L58 25 L52 23 L58 21Z"
          fill={`url(#${uid}-gold)`}
        />
      )}
      {equipped.head === 'head_cloud' && (
        <path
          d="M46 22 Q50 15 56 19 Q60 13 66 19 Q72 16 74 22 Q68 26 52 26 Q46 26 46 22Z"
          fill="#E8F7FF"
          stroke={`url(#${uid}-jade)`}
          strokeWidth="1.2"
        />
      )}
      {equipped.head === 'head_halo' && (
        <ellipse
          cx="60"
          cy="17"
          rx="18"
          ry="4.8"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="2.2"
          opacity="0.95"
        />
      )}
      {equipped.head === 'head_crown' && (
        <g>
          <path
            d="M47 26 L50 15 L56 21 L60 12 L64 21 L70 15 L73 26Z"
            fill={`url(#${uid}-gold)`}
          />
          <circle cx="60" cy="19.5" r="2.4" fill={`url(#${uid}-jade)`} />
        </g>
      )}

      {/* 4. 随身挂件槽位（Charm） */}
      {equipped.charm === 'charm_bell' && (
        <g transform="translate(88, 66)">
          <circle cx="8" cy="10" r="6.5" fill={`url(#${uid}-gold)`} />
          <path d="M4 11 H12" stroke="#9A6B1C" strokeWidth="1.2" />
          <circle cx="8" cy="13.5" r="1.4" fill="#9A6B1C" />
        </g>
      )}
      {equipped.charm === 'charm_jade' && (
        <g transform="translate(88, 64)">
          <circle cx="8" cy="10" r="7" stroke={`url(#${uid}-jade)`} strokeWidth="3.2" />
          <path d="M8 17 V25" stroke="#E85A6B" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {equipped.charm === 'charm_lantern' && (
        <g transform="translate(88, 56)">
          <path d="M8 0 V5" stroke={`url(#${uid}-gold)`} strokeWidth="1.3" />
          <rect x="2.5" y="5" width="11" height="14" rx="5.5" fill={`url(#${uid}-gold)`} opacity="0.88" />
          <rect x="5" y="7.5" width="6" height="9" rx="3" fill="#FFFDF2" opacity="0.85" />
          <path d="M8 19 V24" stroke={`url(#${uid}-gold)`} strokeWidth="1.3" />
        </g>
      )}
      {equipped.charm === 'charm_sword' && (
        <g transform="translate(86, 46) rotate(18 10 20)">
          <path d="M10 2 L13 26 L10 30 L7 26Z" fill={`url(#${uid}-jade)`} />
          <path d="M5 26 H15" stroke={`url(#${uid}-gold)`} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M10 26 V34" stroke={`url(#${uid}-gold)`} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

const MOOD_LINES: Record<CompanionMood, string> = {
  idle: '随时待命，完成指令可攒灵签',
  focus: '专注计时中，我在一旁守着你',
  happy: '赏金入账，灵气肉眼可见上涨',
  sad: '刚被扣钱了，耳朵都耷拉下来了'
};

export function CompanionBar({
  companion,
  mood,
  onOpen
}: {
  companion: CompanionState;
  mood: CompanionMood;
  onOpen: () => void;
}) {
  const opt = getSpiritOption(companion.spirit);
  const equippedCount = [
    companion.equipped.head,
    companion.equipped.aura,
    companion.equipped.charm
  ].filter(Boolean).length;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full hud-frame-wrap px-3 py-2 flex items-center justify-between gap-2.5 text-left hover:border-primary/50 transition-all active:scale-[0.99]"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-panel-sub border border-line flex items-center justify-center shrink-0 overflow-hidden">
          <SpiritAvatar
            spirit={companion.spirit}
            equipped={companion.equipped}
            mood={mood}
            size={38}
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-text-main truncate">{opt.label}</span>
            {equippedCount > 0 && (
              <span className="text-[11px] px-1.5 py-0.2 rounded-md bg-primary/12 text-glow font-hud tabular-hud">
                挂件 {equippedCount}/3
              </span>
            )}
          </div>
          <p className="text-[11px] text-text-muted truncate">{MOOD_LINES[mood]}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/12 border border-primary/30 text-[11px] font-semibold text-glow font-hud tabular-hud">
          <IconSparkle className="w-3 h-3" />
          <span>灵签 {companion.tickets}</span>
        </span>
      </div>
    </button>
  );
}

const SLOT_LABELS: { slot: AccessorySlot; label: string }[] = [
  { slot: 'head', label: '头饰' },
  { slot: 'aura', label: '光效' },
  { slot: 'charm', label: '随身挂件' }
];

const RARITY_STYLES: Record<string, string> = {
  common: 'text-text-muted border-line',
  rare: 'text-positive border-positive/35',
  epic: 'text-glow border-primary/45',
  legendary: 'text-glow border-primary bg-primary/12'
};

export function CompanionModal({
  open,
  coins,
  companion,
  previewSpirit,
  mood,
  onClose,
  onSelectSpirit,
  onDrawAccessory,
  onToggleAccessory
}: {
  open: boolean;
  coins: number;
  companion: CompanionState;
  previewSpirit: SpiritKey | null;
  mood: CompanionMood;
  onClose: () => void;
  onSelectSpirit: (spirit: SpiritKey) => void;
  onDrawAccessory: () => void;
  onToggleAccessory: (accessoryId: string) => void;
}) {
  const [tab, setTab] = useState<'spirits' | 'wardrobe'>('spirits');

  if (!open) return null;

  const displaySpirit = previewSpirit ?? companion.spirit;
  const displayOpt = getSpiritOption(displaySpirit);
  const ownedSet = new Set(companion.ownedAccessories);
  const allOwned = companion.ownedAccessories.length >= ACCESSORY_OPTIONS.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="hud-frame-wrap hud-frame-strong w-full max-w-[400px] animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-frame-body p-4 max-h-[86vh] overflow-y-auto space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-glow">灵伴阁</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-panel-sub border border-line text-text-muted font-hud tabular-hud">
                灵签 {companion.tickets}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost w-9 h-9 flex items-center justify-center"
              aria-label="关闭灵伴阁"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>

          {/* 灵兽展示台 */}
          <div className="rounded-2xl bg-panel-sub border border-line p-4 flex flex-col items-center text-center relative overflow-hidden">
            <div className="holo-scanner" aria-hidden="true" />
            <div className="hud-float-stage">
              <SpiritAvatar
                spirit={displaySpirit}
                equipped={companion.equipped}
                mood={mood}
                size={132}
              />
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="text-sm font-bold text-text-main">{displayOpt.label}</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/12 text-glow">
                {previewSpirit ? '临时预览' : displayOpt.title}
              </span>
            </div>
            <p className="text-[11px] text-text-muted mt-1">
              每完成 3 条指令获赠 1 枚灵签，不扣余额
            </p>
          </div>

          {/* 分栏切换 */}
          <div className="grid grid-cols-2 gap-1.5 bg-panel-sub p-1 rounded-xl border border-line">
            <button
              type="button"
              onClick={() => setTab('spirits')}
              className={`min-h-[36px] py-1.5 rounded-lg text-xs transition-colors ${
                tab === 'spirits'
                  ? 'bg-primary text-btn-ink font-bold'
                  : 'text-text-sub hover:text-text-main font-medium'
              }`}
            >
              切换灵兽 ({SPIRIT_OPTIONS.filter((s) => isSpiritUnlocked(s.key, coins)).length}/
              {SPIRIT_OPTIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('wardrobe')}
              className={`min-h-[36px] py-1.5 rounded-lg text-xs transition-colors ${
                tab === 'wardrobe'
                  ? 'bg-primary text-btn-ink font-bold'
                  : 'text-text-sub hover:text-text-main font-medium'
              }`}
            >
              挂件衣橱 ({companion.ownedAccessories.length}/{ACCESSORY_OPTIONS.length})
            </button>
          </div>

          {tab === 'spirits' ? (
            <div className="grid grid-cols-2 gap-2">
              {SPIRIT_OPTIONS.map((opt) => {
                const unlocked = isSpiritUnlocked(opt.key, coins);
                const active = companion.spirit === opt.key;
                const previewing = previewSpirit === opt.key && !active;
                const gap = Math.max(0, opt.minCoins - coins);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => onSelectSpirit(opt.key)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                      active
                        ? 'border-primary bg-primary/15 text-glow'
                        : previewing
                          ? 'border-primary/70 bg-primary/10 text-glow'
                          : unlocked
                            ? 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                            : 'border-line bg-panel-sub/60 text-text-muted opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-panel-bg border border-line flex items-center justify-center shrink-0">
                      <SpiritAvatar spirit={opt.key} equipped={{}} size={34} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{opt.label}</span>
                        {unlocked ? (
                          opt.minCoins > 0 ? (
                            <IconSparkle className="w-3 h-3 shrink-0 text-glow" />
                          ) : null
                        ) : (
                          <IconLock className="w-3 h-3 shrink-0 text-text-muted" />
                        )}
                      </div>
                      <div className="text-[11px] font-hud tabular-hud text-text-muted truncate">
                        {active
                          ? '当前伴随'
                          : previewing
                            ? `预览中 · ${opt.tierTag}`
                            : unlocked
                              ? opt.tierTag
                              : `${opt.tierTag} · 差 ¥${formatCompactAmount(gap)}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                disabled={allOwned || companion.tickets <= 0}
                onClick={onDrawAccessory}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  !allOwned && companion.tickets > 0
                    ? 'btn-hud-primary min-h-[42px]'
                    : 'min-h-[42px] bg-panel-sub border border-line text-text-muted cursor-not-allowed'
                }`}
              >
                <IconSparkle className="w-3.5 h-3.5" />
                <span>
                  {allOwned
                    ? '已集齐全部 12 款灵件'
                    : companion.tickets > 0
                      ? `抽取新挂件（消耗 1 灵签 · 剩余 ${companion.tickets}）`
                      : '灵签不足（完成 3 条指令获赠 1 枚）'}
                </span>
              </button>

              {SLOT_LABELS.map(({ slot, label }) => {
                const items = ACCESSORY_OPTIONS.filter((a) => a.slot === slot);
                return (
                  <div key={slot} className="space-y-1.5">
                    <span className="text-xs font-semibold text-text-sub block">{label}</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {items.map((item) => {
                        const owned = ownedSet.has(item.id);
                        const equipped = companion.equipped[slot] === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!owned}
                            onClick={() => onToggleAccessory(item.id)}
                            className={`px-2.5 py-2 rounded-xl border text-left transition-all ${
                              equipped
                                ? 'border-primary bg-primary/15 text-glow'
                                : owned
                                  ? 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                                  : 'border-line bg-panel-sub/50 text-text-muted opacity-65 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-semibold truncate">{item.label}</span>
                              <span
                                className={`text-[11px] px-1.5 rounded border shrink-0 ${
                                  RARITY_STYLES[item.rarity]
                                }`}
                              >
                                {item.rarityLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-text-muted mt-0.5">
                              {equipped ? '已穿戴 · 点击卸下' : owned ? '点击穿戴' : '未获得'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
