'use client';

export type TabKey = 'host' | 'directive' | 'pool';

interface BottomNavProps {
  activeTab: TabKey;
  onSwitchTab: (tab: TabKey) => void;
}

export function BottomNav({ activeTab, onSwitchTab }: BottomNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[460px] px-3 pt-1.5 bg-gradient-to-t from-bg-base via-bg-base/95 to-transparent"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-panel-bg backdrop-blur-xl border border-primary/35 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
        <button
          type="button"
          onClick={() => onSwitchTab('host')}
          className={`min-h-[44px] py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
            activeTab === 'host'
              ? 'bg-primary text-[#07090e] font-black'
              : 'text-text-sub hover:text-text-main font-bold'
          }`}
        >
          <span className="text-sm leading-none">◈</span>
          <span className="text-[11px]">宿主面板</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('directive')}
          className={`min-h-[44px] py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all relative ${
            activeTab === 'directive'
              ? 'bg-primary text-[#07090e] font-black'
              : 'text-text-sub hover:text-text-main font-bold'
          }`}
        >
          <span className="text-sm leading-none">⚡</span>
          <span className="text-[11px]">当前指令</span>
          <span className="absolute top-2 right-3.5 w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('pool')}
          className={`min-h-[44px] py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
            activeTab === 'pool'
              ? 'bg-primary text-[#07090e] font-black'
              : 'text-text-sub hover:text-text-main font-bold'
          }`}
        >
          <span className="text-sm leading-none">❖</span>
          <span className="text-[11px]">任务库与等级</span>
        </button>
      </div>
    </nav>
  );
}
