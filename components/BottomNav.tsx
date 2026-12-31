'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { IconBolt, IconLayers, IconReceipt, IconUser } from '@/components/Icons';

export type TabKey = 'directive' | 'tasks' | 'ledger' | 'mine';

interface BottomNavProps {
  activeTab: TabKey;
  hasPenalty: boolean;
  onSwitchTab: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string; Icon: typeof IconBolt }[] = [
  { key: 'directive', label: '执行', Icon: IconBolt },
  { key: 'tasks', label: '指令', Icon: IconLayers },
  { key: 'ledger', label: '账本', Icon: IconReceipt },
  { key: 'mine', label: '我的', Icon: IconUser }
];

export function BottomNav({ activeTab, hasPenalty, onSwitchTab }: BottomNavProps) {
  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 left-0 right-0 z-40 bg-panel-bg/95 backdrop-blur-md border-t border-line"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="w-full max-w-[460px] mx-auto grid grid-cols-4 h-[49px] px-2">
        {TABS.map(({ key, label, Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSwitchTab(key)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors relative ${
                active
                  ? 'text-glow font-semibold'
                  : 'text-text-muted hover:text-text-main font-medium'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="w-[20px] h-[20px] shrink-0" strokeWidth={active ? 2 : 1.65} />
                {key === 'directive' && (
                  <span
                    className={`absolute -top-0.5 -right-1.5 w-1.5 h-1.5 rounded-full ${
                      hasPenalty ? 'bg-negative' : active ? 'bg-primary' : 'bg-positive'
                    }`}
                  />
                )}
              </span>
              <span className="text-[11px] leading-none tracking-[0.04em]">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
