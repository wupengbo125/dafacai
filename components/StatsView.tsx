'use client';

import { useState } from 'react';
import { summarize, type HostState, type LedgerEntry } from '@/lib/host-data';

const TYPE_TEXT: Record<LedgerEntry['type'], string> = {
  earn: '完成',
  penalty: '记过',
  redeem: '兑换'
};

export function StatsView({ state }: { state: HostState }) {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const s = summarize(state.ledger, period);
  const outcome = s.penalty + s.redeem;
  const net = s.earn - outcome;

  return (
    <div className="hud-frame-wrap">
      <div className="hud-frame-body p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black text-glow">{period === 'week' ? '本周' : '本月'}</h2>
          <div className="flex items-center bg-black/50 border border-white/15 rounded-lg p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPeriod('week')}
              className={`px-3 py-1 rounded-md transition-all ${
                period === 'week'
                  ? 'font-black bg-primary text-[#07090e]'
                  : 'font-medium text-text-sub'
              }`}
            >
              本周
            </button>
            <button
              type="button"
              onClick={() => setPeriod('month')}
              className={`px-3 py-1 rounded-md transition-all ${
                period === 'month'
                  ? 'font-black bg-primary text-[#07090e]'
                  : 'font-medium text-text-sub'
              }`}
            >
              本月
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-black/50 border border-white/10 px-2 py-2.5 text-center">
            <div className="text-[10px] text-text-muted mb-1">收入</div>
            <div className="font-hud tabular-hud text-base font-black text-emerald-300 leading-none">
              ¥{s.earn}
            </div>
            <div className="text-[10px] text-text-muted mt-1">{s.earnCount} 次</div>
          </div>
          <div className="rounded-xl bg-black/50 border border-white/10 px-2 py-2.5 text-center">
            <div className="text-[10px] text-text-muted mb-1">支出</div>
            <div className="font-hud tabular-hud text-base font-black text-rose-300 leading-none">
              ¥{outcome}
            </div>
            <div className="text-[10px] text-text-muted mt-1">
              过 ¥{s.penalty} · 兑 ¥{s.redeem}
            </div>
          </div>
          <div className="rounded-xl bg-black/50 border border-primary/35 px-2 py-2.5 text-center">
            <div className="text-[10px] text-text-muted mb-1">净收</div>
            <div
              className={`font-hud tabular-hud text-base font-black leading-none ${
                net >= 0 ? 'text-glow' : 'text-rose-300'
              }`}
            >
              ¥{net}
            </div>
            <div className="text-[10px] text-text-muted mt-1">收入减支出</div>
          </div>
        </div>

        {!s.entries.length ? (
          <div className="text-center text-xs text-text-muted py-8">
            {period === 'week' ? '本周' : '本月'}还没有记录
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[46vh] overflow-y-auto pr-1">
            {s.entries.map((e) => (
              <div
                key={`${e.type}-${e.id}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/45 border border-white/10 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-text-main truncate">{e.title}</div>
                  <div className="text-[10px] text-text-muted font-hud tabular-hud">
                    {e.at} · {TYPE_TEXT[e.type]}
                  </div>
                </div>
                <span
                  className={`font-hud tabular-hud shrink-0 ${
                    e.type === 'earn' ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {e.type === 'earn' ? '+' : '−'}¥{e.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
