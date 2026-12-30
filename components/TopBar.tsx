'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.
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
      className="fixed top-0 left-0 right-0 z-40 bg-bg-base border-b border-line qz-topbar"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
    >
      <div className="w-full max-w-[460px] mx-auto px-4 sm:px-5 pb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="qz-seal" aria-hidden="true">财</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="qz-brand">大发财</span>
              <span
                className={`text-[10px] font-medium px-1.5 py-px rounded-full border whitespace-nowrap ${
                  rank.key === 'debt'
                    ? 'bg-negative-soft border-negative-line text-negative'
                    : 'bg-primary/12 border-primary/30 text-glow'
                }`}
                title={`当前身份：${rank.label}`}
              >
                {rank.label}
              </span>
            </div>
            <div className="qz-brand-sub">宿 主 系 统</div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="text-right" title="总赏金">
            <div className="qz-balance-label">余 额</div>
            <div className="qz-balance font-hud tabular-hud">
              ¥{coins.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenManualEntry}
              className="btn-hud-ghost h-8 px-2.5 flex items-center justify-center text-xs font-semibold whitespace-nowrap"
            >
              记账
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="btn-hud-ghost w-8 h-8 flex items-center justify-center"
              title="设置"
              aria-label="设置"
            >
              <IconSettings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
