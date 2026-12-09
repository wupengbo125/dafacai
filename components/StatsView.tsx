'use client';

import { useState, type FormEvent } from 'react';
import { summarize, type HostState, type LedgerEntry } from '@/lib/host-data';

interface StatsViewProps {
  state: HostState;
  onEditLedger: (id: number, title: string, amount: number) => void;
  onDeleteLedger: (id: number) => void;
}

export function StatsView({ state, onEditLedger, onDeleteLedger }: StatsViewProps) {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [managing, setManaging] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editSign, setEditSign] = useState<1 | -1>(1);

  const s = summarize(state.ledger, period);

  const grouped = Array.from(
    s.entries
      .reduce((map, e) => {
        const key = e.title || (e.amount > 0 ? '加钱' : '扣钱');
        const prev = map.get(key) || { title: key, count: 0, total: 0 };
        prev.count += 1;
        prev.total += e.amount;
        map.set(key, prev);
        return map;
      }, new Map<string, { title: string; count: number; total: number }>())
      .values()
  ).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));

  const startEdit = (e: LedgerEntry) => {
    setEditingId(e.id);
    setEditTitle(e.title);
    setEditAmount(String(Math.abs(e.amount)));
    setEditSign(e.amount >= 0 ? 1 : -1);
  };

  const handleEditSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    if (editingId === null) return;
    const val = parseInt(editAmount, 10);
    if (!Number.isFinite(val) || val <= 0) return;
    onEditLedger(
      editingId,
      editTitle.trim() || (editSign > 0 ? '加钱' : '扣钱'),
      editSign * val
    );
    setEditingId(null);
  };

  return (
    <div className="hud-frame-wrap">
      <div className="hud-frame-body p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-glow">{period === 'week' ? '本周' : '本月'}</h2>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center bg-black/40 border border-white/12 rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPeriod('week')}
                className={`min-h-[32px] px-3 py-1 rounded-lg transition-colors ${
                  period === 'week'
                    ? 'font-bold bg-primary text-[#0a0b0e]'
                    : 'font-medium text-text-sub hover:text-text-main'
                }`}
              >
                本周
              </button>
              <button
                type="button"
                onClick={() => setPeriod('month')}
                className={`min-h-[32px] px-3 py-1 rounded-lg transition-colors ${
                  period === 'month'
                    ? 'font-bold bg-primary text-[#0a0b0e]'
                    : 'font-medium text-text-sub hover:text-text-main'
                }`}
              >
                本月
              </button>
            </div>
            {s.entries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setManaging((v) => !v);
                  setEditingId(null);
                }}
                className={`btn-hud-ghost min-h-[36px] px-3 py-1 text-xs font-semibold ${
                  managing ? 'border-primary text-glow' : ''
                }`}
              >
                {managing ? '完成' : '管理'}
              </button>
            )}
          </div>
        </div>

        {/* 非对称遥测指标：净收主读数 + 加扣两栏分割 */}
        <div className="rounded-xl bg-black/30 border border-white/[0.07] p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs text-text-muted mb-1">净收</div>
              <div
                className={`font-hud tabular-hud text-2xl font-bold leading-none ${
                  s.net >= 0 ? 'text-glow' : 'text-rose-300'
                }`}
              >
                {s.net >= 0 ? '' : '−'}¥{Math.abs(s.net)}
              </div>
            </div>
            <div className="text-xs text-text-muted font-hud tabular-hud">
              共 {s.entries.length} 笔
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.07] grid grid-cols-2 divide-x divide-white/[0.07]">
            <div className="pr-3 flex items-baseline justify-between gap-2">
              <div>
                <div className="text-xs text-text-muted">加钱</div>
                <div className="font-hud tabular-hud text-base font-bold text-emerald-300 mt-0.5">
                  ¥{s.income}
                </div>
              </div>
              <span className="text-xs text-text-muted font-hud tabular-hud">
                {s.incomeCount} 笔
              </span>
            </div>
            <div className="pl-3 flex items-baseline justify-between gap-2">
              <div>
                <div className="text-xs text-text-muted">扣钱</div>
                <div className="font-hud tabular-hud text-base font-bold text-rose-300 mt-0.5">
                  ¥{s.outcome}
                </div>
              </div>
              <span className="text-xs text-text-muted font-hud tabular-hud">
                {s.entries.length - s.incomeCount} 笔
              </span>
            </div>
          </div>
        </div>

        {!s.entries.length ? (
          <div className="text-center text-sm text-text-muted py-8">
            {period === 'week' ? '本周' : '本月'}还没有记录
          </div>
        ) : (
          <div className="space-y-4">
            {grouped.length > 0 && (
              <div>
                <div className="text-xs text-text-muted font-semibold mb-1.5">按条目汇总</div>
                <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                  {grouped.map((g) => (
                    <div
                      key={g.title}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-medium text-text-main truncate">{g.title}</span>
                        <span className="text-xs text-text-muted font-hud tabular-hud shrink-0">
                          {g.count} 次
                        </span>
                      </div>
                      <span
                        className={`font-hud tabular-hud font-semibold shrink-0 ${
                          g.total >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {g.total >= 0 ? '+' : '−'}¥{Math.abs(g.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-xs text-text-muted font-semibold mb-1.5">明细</div>
              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {s.entries.map((e) => (
                  <div key={e.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-text-main truncate">{e.title}</div>
                        <div className="text-[11px] text-text-muted font-hud tabular-hud mt-0.5">
                          {e.at}
                        </div>
                      </div>
                      {managing ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-sm font-hud tabular-hud font-semibold mr-1 ${
                              e.amount > 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {e.amount > 0 ? '+' : '−'}¥{Math.abs(e.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => (editingId === e.id ? setEditingId(null) : startEdit(e))}
                            className="btn-hud-ghost min-h-[36px] px-2.5 py-1 text-xs"
                          >
                            {editingId === e.id ? '收起' : '编辑'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLedger(e.id)}
                            className="min-h-[36px] px-2.5 py-1 text-xs rounded-lg bg-rose-500/10 border border-rose-400/30 text-rose-300 hover:bg-rose-500/20 transition-colors"
                          >
                            撤销
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`text-sm font-hud tabular-hud font-semibold shrink-0 ${
                            e.amount > 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {e.amount > 0 ? '+' : '−'}¥{Math.abs(e.amount)}
                        </span>
                      )}
                    </div>

                    {managing && editingId === e.id && (
                      <form
                        onSubmit={handleEditSubmit}
                        className="mt-2.5 pt-2.5 border-t border-white/[0.07] space-y-2"
                      >
                        <input
                          type="text"
                          maxLength={36}
                          value={editTitle}
                          onChange={(ev) => setEditTitle(ev.target.value)}
                          placeholder="名称"
                          className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
                        />
                        <div className="flex items-center gap-1.5">
                          <div className="flex items-center bg-black/40 border border-white/15 rounded-xl p-0.5 text-xs shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditSign(1)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg ${
                                editSign > 0
                                  ? 'bg-emerald-500 text-white font-bold'
                                  : 'text-text-muted'
                              }`}
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditSign(-1)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg ${
                                editSign < 0
                                  ? 'bg-rose-500 text-white font-bold'
                                  : 'text-text-muted'
                              }`}
                            >
                              −
                            </button>
                          </div>
                          <div className="flex-1 flex items-center gap-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 focus-within:border-primary">
                            <span className="text-primary font-bold text-sm">¥</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={99999}
                              value={editAmount}
                              onChange={(ev) => setEditAmount(ev.target.value)}
                              className="w-full bg-transparent text-sm font-hud tabular-hud text-text-main focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            className="btn-hud-primary min-h-[38px] px-3.5 py-1.5 text-xs shrink-0"
                          >
                            保存
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
