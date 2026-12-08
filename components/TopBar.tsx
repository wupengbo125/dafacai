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
    <header className="flex items-center justify-between gap-2 px-1 pt-0.5">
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
    </header>
  );
}
