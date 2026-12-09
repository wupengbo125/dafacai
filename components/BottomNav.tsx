'use client';

import { IconBolt, IconLayers } from '@/components/Icons';

export type TabKey = 'directive' | 'archive';

interface BottomNavProps {
  activeTab: TabKey;
  hasPenalty: boolean;
  onSwitchTab: (tab: TabKey) => void;
}

export function BottomNav({ activeTab, hasPenalty, onSwitchTab }: BottomNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[460px] px-3 pt-1.5 bg-gradient-to-t from-bg-base via-bg-base/95 to-transparent"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-panel-bg border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={() => onSwitchTab('directive')}
          className={`min-h-[44px] py-2 px-3 rounded-xl flex items-center justify-center gap-2 transition-colors relative ${
            activeTab === 'directive'
              ? 'bg-primary text-[#0a0b0e] font-bold'
              : 'text-text-sub hover:text-text-main font-medium'
          }`}
        >
          <IconBolt className="w-4 h-4 shrink-0" />
          <span className="text-[13px]">指令终端</span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              hasPenalty
                ? 'bg-rose-400'
                : activeTab === 'directive'
                  ? 'bg-[#0a0b0e]/60'
                  : 'bg-emerald-400'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('archive')}
          className={`min-h-[44px] py-2 px-3 rounded-xl flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'archive'
              ? 'bg-primary text-[#0a0b0e] font-bold'
              : 'text-text-sub hover:text-text-main font-medium'
          }`}
        >
          <IconLayers className="w-4 h-4 shrink-0" />
          <span className="text-[13px]">系统档案</span>
        </button>
      </div>
    </nav>
  );
}
