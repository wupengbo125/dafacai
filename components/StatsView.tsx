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
      <div className="hud-frame-body p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black text-glow">{period === 'week' ? '本周' : '本月'}</h2>
          <div className="flex items-center gap-1.5">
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
            {s.entries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setManaging((v) => !v);
                  setEditingId(null);
                }}
                className={`btn-hud-ghost px-2.5 py-1 text-[11px] font-bold ${
                  managing ? 'border-primary text-glow' : ''
                }`}
              >
                {managing ? '完成' : '管理'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-black/50 border border-white/10 px-2 py-2.5 text-center">
            <div className="text-[10px] text-text-muted mb-1">加钱</div>
            <div className="font-hud tabular-hud text-base font-black text-emerald-300 leading-none">
              ¥{s.income}
            </div>
            <div className="text-[10px] text-text-muted mt-1">{s.incomeCount} 笔</div>
          </div>
          <div className="rounded-xl bg-black/50 border border-white/10 px-2 py-2.5 text-center">
            <div className="text-[10px] text-text-muted mb-1">扣钱</div>
            <div className="font-hud tabular-hud text-base font-black text-rose-300 leading-none">
              ¥{s.outcome}
            </div>
            <div className="text-[10px] text-text-muted mt-1">共 {s.entries.length - s.incomeCount} 笔</div>
          </div>
          <div className="rounded-xl bg-black/50 border border-primary/35 px-2 py-2.5 text-center">
            <div className="text-[10px] text-text-muted mb-1">净收</div>
            <div
              className={`font-hud tabular-hud text-base font-black leading-none ${
                s.net >= 0 ? 'text-glow' : 'text-rose-300'
              }`}
            >
              ¥{s.net}
            </div>
            <div className="text-[10px] text-text-muted mt-1">加钱减扣钱</div>
          </div>
        </div>

        {!s.entries.length ? (
          <div className="text-center text-xs text-text-muted py-8">
            {period === 'week' ? '本周' : '本月'}还没有记录
          </div>
        ) : (
          <div className="space-y-3">
            {grouped.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-text-muted font-bold">按条目汇总</div>
                {grouped.map((g) => (
                  <div
                    key={g.title}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/45 border border-white/10 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-bold text-text-main truncate">{g.title}</span>
                      <span className="text-[10px] text-text-muted font-hud tabular-hud shrink-0">
                        {g.count} 次
                      </span>
                    </div>
                    <span
                      className={`font-hud tabular-hud shrink-0 ${
                        g.total >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {g.total >= 0 ? '+' : '−'}¥{Math.abs(g.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] text-text-muted font-bold">明细</div>
              {s.entries.map((e) => (
                <div
                  key={e.id}
                  className="px-3 py-2 rounded-lg bg-black/45 border border-white/10 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-text-main truncate">{e.title}</div>
                      <div className="text-[10px] text-text-muted font-hud tabular-hud">{e.at}</div>
                    </div>
                    {managing ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`font-hud tabular-hud mr-1 ${
                            e.amount > 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {e.amount > 0 ? '+' : '−'}¥{Math.abs(e.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => (editingId === e.id ? setEditingId(null) : startEdit(e))}
                          className="btn-hud-ghost px-2 py-1 text-[11px]"
                        >
                          {editingId === e.id ? '收起' : '编辑'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLedger(e.id)}
                          className="px-2 py-1 text-[11px] rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20 transition-colors"
                        >
                          撤销
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`font-hud tabular-hud shrink-0 ${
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
                      className="mt-2 pt-2 border-t border-white/10 space-y-2"
                    >
                      <input
                        type="text"
                        maxLength={36}
                        value={editTitle}
                        onChange={(ev) => setEditTitle(ev.target.value)}
                        placeholder="名称"
                        className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-text-main focus:outline-none focus:border-primary"
                      />
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center bg-black/65 border border-white/15 rounded-lg p-0.5 text-[11px] shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditSign(1)}
                            className={`px-2 py-1 rounded ${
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
                            className={`px-2 py-1 rounded ${
                              editSign < 0
                                ? 'bg-rose-500 text-white font-bold'
                                : 'text-text-muted'
                            }`}
                          >
                            −
                          </button>
                        </div>
                        <div className="flex-1 flex items-center gap-1 bg-black/65 border border-white/15 rounded-lg px-2.5 py-1.5 focus-within:border-primary">
                          <span className="text-primary font-bold text-xs">¥</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={99999}
                            value={editAmount}
                            onChange={(ev) => setEditAmount(ev.target.value)}
                            className="w-full bg-transparent text-xs font-hud tabular-hud text-text-main focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn-hud-primary px-3 py-1.5 text-xs font-black shrink-0"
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
        )}
      </div>
    </div>
  );
}
