'use client';

import { useState, type FormEvent } from 'react';
import {
  summarize,
  type HostState,
  type LedgerEntry,
  type ReportPeriod
} from '@/lib/host-data';
import { IconChevronLeft, IconChevronRight } from '@/components/Icons';

interface StatsViewProps {
  state: HostState;
  onEditLedger: (id: number, title: string, amount: number) => void;
  onDeleteLedger: (id: number) => void;
}

const PERIOD_TABS: { key: ReportPeriod; label: string }[] = [
  { key: 'week', label: '周' },
  { key: 'month', label: '月' },
  { key: 'year', label: '年' },
  { key: 'all', label: '全部' }
];

type LedgerFilter = 'all' | 'income' | 'outcome';

const FILTER_TABS: { key: LedgerFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'income', label: '加钱' },
  { key: 'outcome', label: '扣钱' }
];

export function StatsView({ state, onEditLedger, onDeleteLedger }: StatsViewProps) {
  const [period, setPeriod] = useState<ReportPeriod>('month');
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [managing, setManaging] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editSign, setEditSign] = useState<1 | -1>(1);

  const s = summarize(state.ledger, period, offset);

  const filteredEntries =
    filter === 'all'
      ? s.entries
      : filter === 'income'
        ? s.entries.filter((e) => e.amount > 0)
        : s.entries.filter((e) => e.amount < 0);

  const grouped = Array.from(
    s.entries
      .reduce((map, e) => {
        const key = e.title || (e.amount > 0 ? '加钱' : '扣钱');
        const prev = map.get(key) || { title: key, count: 0, total: 0 };
        prev.count += 1;
        prev.total = Math.round((prev.total + e.amount) * 100) / 100;
        map.set(key, prev);
        return map;
      }, new Map<string, { title: string; count: number; total: number }>())
      .values()
  ).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));

  const maxBucket = Math.max(
    1,
    ...s.buckets.flatMap((b) => [b.income, b.outcome])
  );

  const showBucketLabel = (idx: number, total: number): boolean => {
    if (total <= 7) return true;
    if (period === 'year') return idx === 0 || idx === 3 || idx === 6 || idx === 9 || idx === 11;
    if (period === 'month') return idx === 0 || idx === 9 || idx === 19 || idx === total - 1;
    return idx === 0 || idx === total - 1 || idx === Math.floor(total / 2);
  };

  const switchPeriod = (next: ReportPeriod) => {
    setPeriod(next);
    setOffset(0);
    setFilter('all');
    setEditingId(null);
  };

  const startEdit = (e: LedgerEntry) => {
    setEditingId(e.id);
    setEditTitle(e.title);
    setEditAmount(String(Math.abs(e.amount)));
    setEditSign(e.amount >= 0 ? 1 : -1);
  };

  const handleEditSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    if (editingId === null) return;
    const raw = Number(editAmount);
    const val = Math.round(raw * 100) / 100;
    if (!Number.isFinite(raw) || val <= 0) return;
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
          <div className="flex items-center bg-panel-sub border border-line rounded-xl p-0.5 text-xs">
            {PERIOD_TABS.map((tab) => {
              const active = period === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => switchPeriod(tab.key)}
                  className={`min-h-[32px] px-3 py-1 rounded-lg transition-colors ${
                    active
                      ? 'font-bold bg-primary text-btn-ink'
                      : 'font-medium text-text-sub hover:text-text-main'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {s.entries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setManaging((v) => !v);
                setEditingId(null);
              }}
              className={`btn-hud-ghost min-h-[36px] px-3 py-1 text-xs font-semibold shrink-0 ${
                managing ? 'border-primary text-glow' : ''
              }`}
            >
              {managing ? '完成' : '管理'}
            </button>
          )}
        </div>

        {/* 周期翻页条 */}
        {period !== 'all' && (
          <div className="flex items-center justify-between gap-2 bg-panel-sub/70 border border-line rounded-xl px-1.5 py-1">
            <button
              type="button"
              onClick={() => {
                setOffset((o) => o - 1);
                setEditingId(null);
              }}
              aria-label="上一期"
              className="min-h-[32px] w-8 flex items-center justify-center rounded-lg text-text-sub hover:text-text-main hover:bg-panel-bg transition-colors"
            >
              <IconChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-text-main font-hud tabular-hud truncate">
                {s.label}
              </span>
              {offset < 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOffset(0);
                    setEditingId(null);
                  }}
                  className="text-[11px] font-medium text-glow px-1.5 py-0.5 rounded bg-primary/12 hover:bg-primary/20 transition-colors shrink-0"
                >
                  回本期
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={offset >= 0}
              onClick={() => {
                setOffset((o) => Math.min(0, o + 1));
                setEditingId(null);
              }}
              aria-label="下一期"
              className={`min-h-[32px] w-8 flex items-center justify-center rounded-lg transition-colors ${
                offset >= 0
                  ? 'text-text-muted/35 cursor-not-allowed'
                  : 'text-text-sub hover:text-text-main hover:bg-panel-bg'
              }`}
            >
              <IconChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 非对称遥测指标：净收主读数 + 环比 + 加扣两栏 + 趋势柱图 */}
        <div className="rounded-xl bg-panel-sub border border-line p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs text-text-muted mb-1">净收</div>
              <div
                className={`font-hud tabular-hud text-2xl font-bold leading-none ${
                  s.net >= 0 ? 'text-glow' : 'text-negative'
                }`}
              >
                {s.net >= 0 ? '' : '−'}¥{Math.abs(s.net)}
              </div>
            </div>
            <div className="text-right space-y-0.5">
              <div className="text-xs text-text-muted font-hud tabular-hud">
                共 {s.entries.length} 笔
              </div>
              {s.netDelta !== null && s.prevLabel && (
                <div
                  className={`text-[11px] font-hud tabular-hud font-medium ${
                    s.netDelta > 0
                      ? 'text-positive'
                      : s.netDelta < 0
                        ? 'text-negative'
                        : 'text-text-muted'
                  }`}
                >
                  {s.prevLabel} {s.netDelta >= 0 ? '+' : '−'}¥{Math.abs(s.netDelta)}
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-line grid grid-cols-2 divide-x divide-line">
            <div className="pr-3 flex items-baseline justify-between gap-2">
              <div>
                <div className="text-xs text-text-muted">加钱</div>
                <div className="font-hud tabular-hud text-base font-bold text-positive mt-0.5">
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
                <div className="font-hud tabular-hud text-base font-bold text-negative mt-0.5">
                  ¥{s.outcome}
                </div>
              </div>
              <span className="text-xs text-text-muted font-hud tabular-hud">
                {s.entries.length - s.incomeCount} 笔
              </span>
            </div>
          </div>

          {s.entries.length > 0 && s.buckets.length > 0 && (
            <div className="pt-3 border-t border-line space-y-2">
              <div className="flex items-center justify-between text-[11px] text-text-muted">
                <span>收支分布</span>
                <span className="inline-flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-positive" />
                    加钱
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-negative" />
                    扣钱
                  </span>
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-stretch gap-[2px]">
                  {s.buckets.map((b) => {
                    const upPct = b.income > 0 ? Math.max(10, Math.round((b.income / maxBucket) * 100)) : 0;
                    const downPct = b.outcome > 0 ? Math.max(10, Math.round((b.outcome / maxBucket) * 100)) : 0;
                    return (
                      <div
                        key={b.key}
                        className="flex-1 min-w-0 flex flex-col items-center"
                        title={`${b.key} · 加 ¥${b.income} / 扣 ¥${b.outcome}`}
                      >
                        <div className="w-full h-7 flex items-end justify-center">
                          {upPct > 0 && (
                            <div
                              className="w-full max-w-[12px] rounded-t-[2px] bg-positive/80"
                              style={{ height: `${upPct}%` }}
                            />
                          )}
                        </div>
                        <div className="w-full h-px bg-line" />
                        <div className="w-full h-7 flex items-start justify-center">
                          {downPct > 0 && (
                            <div
                              className="w-full max-w-[12px] rounded-b-[2px] bg-negative/80"
                              style={{ height: `${downPct}%` }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-[2px]">
                  {s.buckets.map((b, idx) => (
                    <span
                      key={b.key}
                      className="flex-1 min-w-0 text-center text-[9px] font-hud tabular-hud text-text-muted leading-none truncate"
                    >
                      {showBucketLabel(idx, s.buckets.length) ? b.label : ''}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {!s.entries.length ? (
          <div className="text-center text-sm text-text-muted py-8">
            {period === 'all' ? '还没有记录' : `${s.label}还没有记录`}
          </div>
        ) : (
          <div className="space-y-4">
            {grouped.length > 0 && (
              <div>
                <div className="text-xs text-text-muted font-semibold mb-1.5">按条目汇总</div>
                <div className="divide-y divide-line border-t border-line">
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
                          g.total >= 0 ? 'text-positive' : 'text-negative'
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
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs text-text-muted font-semibold">明细</span>
                <div className="flex items-center gap-1">
                  {FILTER_TABS.map((f) => {
                    const active = filter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setFilter(f.key)}
                        className={`px-2 py-0.5 rounded-md text-[11px] transition-colors ${
                          active
                            ? 'bg-primary/15 text-glow font-semibold'
                            : 'text-text-muted hover:text-text-main'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredEntries.length === 0 ? (
                <div className="text-center text-xs text-text-muted py-5 border-t border-line">
                  该筛选下暂无记录
                </div>
              ) : (
                <div className="divide-y divide-line border-t border-line">
                  {filteredEntries.map((e) => (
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
                                e.amount > 0 ? 'text-positive' : 'text-negative'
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
                              className="min-h-[36px] px-2.5 py-1 text-xs rounded-lg bg-negative-soft border border-negative-line text-negative hover:opacity-85 transition-opacity"
                            >
                              撤销
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`text-sm font-hud tabular-hud font-semibold shrink-0 ${
                              e.amount > 0 ? 'text-positive' : 'text-negative'
                            }`}
                          >
                            {e.amount > 0 ? '+' : '−'}¥{Math.abs(e.amount)}
                          </span>
                        )}
                      </div>

                      {managing && editingId === e.id && (
                        <form
                          onSubmit={handleEditSubmit}
                          className="mt-2.5 pt-2.5 border-t border-line space-y-2"
                        >
                          <input
                            type="text"
                            maxLength={36}
                            value={editTitle}
                            onChange={(ev) => setEditTitle(ev.target.value)}
                            placeholder="名称"
                            className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
                          />
                          <div className="flex items-center gap-1.5">
                            <div className="flex items-center bg-panel-sub border border-line-strong rounded-xl p-0.5 text-xs shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditSign(1)}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg ${
                                  editSign > 0
                                    ? 'bg-positive text-white font-bold'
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
                                    ? 'bg-negative text-white font-bold'
                                    : 'text-text-muted'
                                }`}
                              >
                                −
                              </button>
                            </div>
                            <div className="flex-1 flex items-center gap-1 bg-panel-sub border border-line-strong rounded-xl px-3 py-2 focus-within:border-primary">
                              <span className="text-primary font-bold text-sm">¥</span>
                              <input
                                type="number"
                                step="any"
                                min={0.01}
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
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
