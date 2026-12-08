'use client';

export type TabKey = 'directive' | 'mistakes' | 'archive';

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
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-panel-bg backdrop-blur-xl border border-primary/35 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
        <button
          type="button"
          onClick={() => onSwitchTab('directive')}
          className={`min-h-[44px] py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all relative ${
            activeTab === 'directive'
              ? 'bg-primary text-[#07090e] font-black'
              : 'text-text-sub hover:text-text-main font-bold'
          }`}
        >
          <span className="text-sm leading-none">⚡</span>
          <span className="text-xs">指令</span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              hasPenalty ? 'bg-rose-500 animate-ping' : 'bg-emerald-400 animate-pulse'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('mistakes')}
          className={`min-h-[44px] py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'mistakes'
              ? 'bg-rose-500 text-white font-black'
              : 'text-text-sub hover:text-text-main font-bold'
          }`}
        >
          <span className="text-sm leading-none">✕</span>
          <span className="text-xs">犯错</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('archive')}
          className={`min-h-[44px] py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'archive'
              ? 'bg-primary text-[#07090e] font-black'
              : 'text-text-sub hover:text-text-main font-bold'
          }`}
        >
          <span className="text-sm leading-none">❖</span>
          <span className="text-xs">档案</span>
        </button>

      </div>
    </nav>
  );
}
