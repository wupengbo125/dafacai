'use client';

import { getWealthRank } from '@/lib/host-data';
import { IconSettings } from '@/components/Icons';

interface TopBarProps {
  coins: number;
  onOpenManualEntry: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  coins,
  onOpenManualEntry,
  onOpenSettings
}: TopBarProps) {
  const rank = getWealthRank(coins);

  return (
    <header
      className="fixed top-0 left-0 right-0 z-40 bg-bg-base border-b border-line"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
    >
      <div className="w-full max-w-[460px] mx-auto px-3.5 sm:px-5 pb-2.5 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
          <span className="font-bold text-sm tracking-[0.1em] sm:tracking-[0.12em] text-text-main whitespace-nowrap">
            宿主系统
          </span>
          <span
            className={`text-[11px] font-medium px-1.5 sm:px-2 py-0.5 rounded-full border whitespace-nowrap truncate ${
              rank.key === 'debt'
                ? 'bg-negative-soft border-negative-line text-negative'
                : 'bg-primary/12 border-primary/30 text-glow'
            }`}
            title={`当前身份：${rank.label}`}
          >
            {rank.label}
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div
            className="flex items-center gap-1 px-2 sm:px-2.5 h-10 rounded-xl bg-panel-bg border border-primary/35"
            title="总赏金"
          >
            <span className="text-xs text-text-muted font-medium">¥</span>
            <span className="font-hud tabular-hud text-sm font-bold text-glow leading-none">
              {coins}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenManualEntry}
            className="btn-hud-ghost h-10 px-2.5 sm:px-3 flex items-center justify-center text-xs font-semibold whitespace-nowrap"
          >
            记账
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-hud-ghost w-10 h-10 flex items-center justify-center"
            title="设置"
            aria-label="设置"
          >
            <IconSettings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
