'use client';

import type { StyleTheme } from '@/lib/host-data';
import { IconPlusMinus, IconSettings } from '@/components/Icons';

interface TopBarProps {
  styleTheme: StyleTheme;
  coins: number;
  onOpenManualEntry: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  styleTheme,
  coins,
  onOpenManualEntry,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header
      className="fixed top-0 left-0 right-0 z-40 bg-bg-base border-b border-white/[0.07]"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
    >
      <div className="w-full max-w-[460px] mx-auto px-[18px] sm:px-5 pb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
          <span className="font-bold text-sm tracking-[0.14em] text-text-main whitespace-nowrap">
            宿主系统
          </span>
          <span className="font-hud text-[11px] tracking-widest text-text-muted whitespace-nowrap hidden sm:inline">
            {styleTheme === 'gold' ? 'BRUSHED·GOLD' : 'SLATE·TEAL'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center gap-1 px-2.5 h-10 rounded-xl bg-panel-bg border border-primary/35"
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
            className="btn-hud-ghost w-10 h-10 flex items-center justify-center"
            title="记一笔"
            aria-label="记一笔"
          >
            <IconPlusMinus className="w-4 h-4" />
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
