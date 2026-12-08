'use client';

import type { StyleTheme } from '@/lib/host-data';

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
      className="fixed top-0 left-0 right-0 z-40 bg-bg-base border-b border-white/[0.06]"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
    >
      <div className="w-full max-w-[460px] mx-auto px-[18px] sm:px-5 pb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-primary-bright shadow-[0_0_8px_var(--primary)] animate-pulse shrink-0" />
          <span className="font-black text-sm tracking-[0.18em] text-glow whitespace-nowrap">宿主系统</span>
          <span className="font-hud text-[11px] tracking-widest text-text-muted whitespace-nowrap hidden sm:inline">
            {styleTheme === 'gold' ? 'GOLD·HUD' : 'CYBER·HOLO'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/60 border border-primary/50 shadow-[0_0_10px_rgba(251,191,36,0.15)]"
            title="总赏金"
          >
            <span className="text-[10px] text-text-muted font-bold">¥</span>
            <span className="font-hud tabular-hud text-sm font-black text-glow leading-none">
              {coins}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenManualEntry}
            className="btn-hud-ghost w-8 h-8 flex items-center justify-center font-hud font-bold text-sm"
            title="记一笔"
            aria-label="记一笔"
          >
            ±
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-hud-ghost w-8 h-8 flex items-center justify-center text-xs"
            title="设置"
            aria-label="设置"
          >
            ⚙
          </button>
        </div>
      </div>
    </header>
  );
}
