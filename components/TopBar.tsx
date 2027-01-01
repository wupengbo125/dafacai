'use client';

import { useEffect, useRef, useState } from 'react';
import { getWealthRank } from '@/lib/cosmetics';

interface TopBarProps {
  coins: number;
  onBalanceClick?: () => void;
}

export function TopBar({ coins, onBalanceClick }: TopBarProps) {
  const rank = getWealthRank(coins);
  const targetCoins = Math.round(coins);
  const [displayCoins, setDisplayCoins] = useState(targetCoins);
  const [deltaFlash, setDeltaFlash] = useState<{ id: number; amount: number } | null>(null);
  const prevTargetRef = useRef<number | null>(null);
  const displayedRef = useRef<number>(targetCoins);
  const seqRef = useRef(0);

  useEffect(() => {
    const prev = prevTargetRef.current;
    prevTargetRef.current = targetCoins;
    if (prev === null || prev === targetCoins) {
      displayedRef.current = targetCoins;
      setDisplayCoins(targetCoins);
      return;
    }

    const diff = targetCoins - prev;
    const flashId = ++seqRef.current;
    setDeltaFlash({ id: flashId, amount: diff });
    const clearTimer = window.setTimeout(() => {
      setDeltaFlash((cur) => (cur?.id === flashId ? null : cur));
    }, 1500);

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      displayedRef.current = targetCoins;
      setDisplayCoins(targetCoins);
      return () => window.clearTimeout(clearTimer);
    }

    const from = displayedRef.current;
    const startTs = performance.now();
    const duration = 520;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(from + (targetCoins - from) * eased);
      displayedRef.current = val;
      setDisplayCoins(val);
      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(clearTimer);
    };
  }, [targetCoins]);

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

        <button
          type="button"
          onClick={onBalanceClick}
          aria-label="快捷记账与违纪扣款"
          title="点此快捷记一笔或记违纪"
          className="relative flex items-baseline gap-1.5 shrink-0 px-2.5 py-1 -mr-1 rounded-full border border-primary/25 bg-primary/10 hover:bg-primary/15 active:scale-95 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer"
        >
          {deltaFlash && (
            <span
              key={deltaFlash.id}
              aria-hidden="true"
              className={`qz-balance-delta font-hud tabular-hud ${
                deltaFlash.amount > 0 ? 'is-gain' : 'is-loss'
              }`}
            >
              {deltaFlash.amount > 0 ? '+' : '−'}¥{Math.abs(deltaFlash.amount).toLocaleString('zh-CN')}
            </span>
          )}
          <span className="text-[11px] text-text-muted">金库</span>
          <span
            className={`qz-balance font-hud tabular-hud transition-transform duration-200 ${
              displayCoins < 0 ? 'text-negative' : ''
            } ${deltaFlash ? (deltaFlash.amount > 0 ? 'qz-balance-flash-gain' : 'qz-balance-flash-loss') : ''}`}
          >
            {displayCoins < 0 ? '−' : ''}¥{Math.abs(displayCoins).toLocaleString('zh-CN')}
          </span>
        </button>
      </div>
    </header>
  );
}
