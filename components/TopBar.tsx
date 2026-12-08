'use client';

import type { StyleTheme } from '@/lib/host-data';

interface TopBarProps {
  styleTheme: StyleTheme;
  soundEnabled: boolean;
  coins: number;
  onSetStyle: (style: StyleTheme) => void;
  onOpenManualEntry: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  styleTheme,
  soundEnabled,
  coins,
  onSetStyle,
  onOpenManualEntry,
  onToggleSound,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="flex items-center justify-between px-1 pt-0.5">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-primary-bright shadow-[0_0_8px_var(--primary)] animate-pulse" />
        <span className="font-black text-sm tracking-[0.18em] text-glow">宿主系统</span>
        <span className="font-hud text-[11px] tracking-widest text-text-muted">
          {styleTheme === 'gold' ? 'GOLD·HUD' : 'CYBER·HOLO'}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <div
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/60 border border-primary/50 shadow-[0_0_10px_rgba(251,191,36,0.15)]"
          title="总赏金"
        >
          <span className="text-[10px] text-text-muted font-bold">¥</span>
          <span className="font-hud tabular-hud text-sm font-black text-glow leading-none">
            {coins}
          </span>
        </div>
        <div className="flex items-center bg-black/50 border border-white/15 rounded-lg p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => onSetStyle('gold')}
            className={`px-2 py-1 rounded-md transition-all ${
              styleTheme === 'gold'
                ? 'font-black bg-primary text-[#07090e]'
                : 'font-medium text-text-sub hover:text-text-main'
            }`}
          >
            黑金
          </button>
          <button
            type="button"
            onClick={() => onSetStyle('cyber')}
            className={`px-2 py-1 rounded-md transition-all ${
              styleTheme === 'cyber'
                ? 'font-black bg-primary text-[#07090e]'
                : 'font-medium text-text-sub hover:text-text-main'
            }`}
          >
            赛博
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenManualEntry}
          className="btn-hud-ghost w-8 h-8 flex items-center justify-center text-xs"
          title="记一笔"
          aria-label="记一笔"
        >
          ✎
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="btn-hud-ghost w-8 h-8 flex items-center justify-center text-xs"
          title="提示音"
          aria-label="提示音"
        >
          {soundEnabled ? '🔊' : '🔇'}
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
