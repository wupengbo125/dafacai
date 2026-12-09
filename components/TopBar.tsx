'use client';

import { THEME_OPTIONS, type StyleTheme } from '@/lib/host-data';
import { IconSettings } from '@/components/Icons';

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
  const themeLabel = THEME_OPTIONS.find((t) => t.key === styleTheme)?.label || '雾蓝';

  return (
    <header
      className="fixed top-0 left-0 right-0 z-40 bg-bg-base border-b border-line"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
    >
      <div className="w-full max-w-[460px] mx-auto px-[18px] sm:px-5 pb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
          <span className="font-bold text-sm tracking-[0.14em] text-text-main whitespace-nowrap">
            宿主系统
          </span>
          <span className="text-[11px] tracking-wider text-text-muted whitespace-nowrap hidden sm:inline">
            {themeLabel}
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
            className="btn-hud-ghost h-10 px-3 flex items-center justify-center text-xs font-semibold whitespace-nowrap"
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
