'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { IconBolt, IconCompass, IconReceipt, IconUser } from '@/components/Icons';

export type TabKey = 'directive' | 'discover' | 'ledger' | 'mine';

interface BottomNavProps {
  activeTab: TabKey;
  hasPenalty: boolean;
  onSwitchTab: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string; Icon: typeof IconBolt }[] = [
  { key: 'directive', label: '执行', Icon: IconBolt },
  { key: 'discover', label: '发现', Icon: IconCompass },
  { key: 'ledger', label: '账本', Icon: IconReceipt },
  { key: 'mine', label: '我的', Icon: IconUser }
];

export function BottomNav({ activeTab, hasPenalty, onSwitchTab }: BottomNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[460px] px-3 pt-1.5 pb-safe-offset-3 bg-gradient-to-t from-bg-base via-bg-base/95 to-transparent"
    >
      <div
        className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-panel-bg border border-line-strong"
        style={{ boxShadow: 'var(--shadow-dock)' }}
      >
        {TABS.map(({ key, label, Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSwitchTab(key)}
              className={`min-h-[50px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors relative ${
                active
                  ? 'bg-primary text-btn-ink font-bold'
                  : 'text-text-sub hover:text-text-main font-medium'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="text-[11px] tracking-[0.2em]">{label}</span>
              {key === 'directive' && (
                <span
                  className={`absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full ${
                    hasPenalty ? 'bg-negative' : active ? 'bg-btn-ink/60' : 'bg-positive'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
