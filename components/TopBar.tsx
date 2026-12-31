'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.
import { getWealthRank } from '@/lib/host-data';

interface TopBarProps {
  coins: number;
}

export function TopBar({ coins }: TopBarProps) {
  const rank = getWealthRank(coins);

  return (
    <header
      className="fixed top-0 left-0 right-0 z-40 bg-bg-base border-b border-line qz-topbar"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
    >
      <div className="w-full max-w-[460px] mx-auto px-4 sm:px-5 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="host-emblem" aria-hidden="true">
            <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none">
              <path d="M10 2.5L17 10L10 17.5L3 10L10 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="10" cy="10" r="2.2" fill="currentColor" />
            </svg>
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="qz-brand truncate">大发财</span>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${
                rank.key === 'debt'
                  ? 'bg-negative-soft border-negative-line text-negative'
                  : 'bg-primary/10 border-primary/25 text-glow'
              }`}
              title={`当前身份：${rank.label}`}
            >
              {rank.label}
            </span>
          </div>
        </div>

        <div className="flex items-baseline gap-1.5 shrink-0" title="系统余额">
          <span className="text-[11px] text-text-muted">余额</span>
          <span className={`qz-balance font-hud tabular-hud ${coins < 0 ? 'text-negative' : ''}`}>
            {coins < 0 ? '−' : ''}¥{Math.abs(Math.round(coins)).toLocaleString('zh-CN')}
          </span>
        </div>
      </div>
    </header>
  );
}
