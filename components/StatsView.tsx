'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { useState, type FormEvent } from 'react';
import {
  groupLedgerEntries,
  resolveLedgerEntryTitle,
  summarize,
  type HostState,
  type LedgerEntry,
  type ReportPeriod
} from '@/lib/host-data';
import { IconChevronLeft, IconChevronRight, IconEdit, IconTrash } from '@/components/Icons';
import { SwipeRow, type SwipeAction } from '@/components/SwipeRow';

interface StatsViewProps {
  state: HostState;
  onEditLedger: (id: number, title: string, amount: number) => void;
  onDeleteLedger: (id: number) => void;
}

const PERIOD_TABS: { key: ReportPeriod; label: string; netLabel: string }[] = [
  { key: 'day', label: '今日', netLabel: '今日结余' },
  { key: 'week', label: '本周', netLabel: '本周结余' },
  { key: 'month', label: '本月', netLabel: '本月结余' },
  { key: 'year', label: '本年', netLabel: '本年结余' },
  { key: 'all', label: '全部', netLabel: '全部结余' }
];

type LedgerFilter = 'all' | 'income' | 'outcome';
type DetailTab = 'summary' | 'ledger';

const FILTER_TABS: { key: LedgerFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'income', label: '入账' },
  { key: 'outcome', label: '扣款' }
];

export function StatsView({ state, onEditLedger, onDeleteLedger }: StatsViewProps) {
  const [period, setPeriod] = useState<ReportPeriod>('day');
  const [offset, setOffset] = useState(0);
  const [detailTab, setDetailTab] = useState<DetailTab>('ledger');
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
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

  const allGrouped = groupLedgerEntries(s.entries, state.tasks, state.mistakes);
  const grouped =
    filter === 'all'
      ? allGrouped
      : groupLedgerEntries(filteredEntries, state.tasks, state.mistakes);

  const maxGroupedAbs = Math.max(1, ...grouped.map((g) => Math.abs(g.total)));

  const maxBucket = Math.max(
    1,
    ...s.buckets.flatMap((b) => [b.income, b.outcome])
  );

  const showBucketLabel = (idx: number, total: number): boolean => {
    if (total <= 7) return true;
    if (period === 'day') return idx === 0 || idx === 6 || idx === 12 || idx === 18 || idx === 23;
    if (period === 'year') return idx === 0 || idx === 3 || idx === 6 || idx === 9 || idx === 11;
    if (period === 'month') return idx === 0 || idx === 9 || idx === 19 || idx === total - 1;
    return idx === 0 || idx === total - 1 || idx === Math.floor(total / 2);
  };

  const switchPeriod = (next: ReportPeriod) => {
    setPeriod(next);
    setOffset(0);
    setFilter('all');
    setEditingId(null);
    setConfirmDeleteId(null);
    setOpenSwipeId(null);
    setExpandedIds(new Set());
  };

  const toggleExpand = (id: number) => {
    setConfirmDeleteId(null);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startEdit = (e: LedgerEntry) => {
    setOpenSwipeId(null);
    setEditingId(e.id);
    setEditTitle(resolveLedgerEntryTitle(e, state.tasks, state.mistakes));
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
    <div className="space-y-3">
      {/* 账册票据头：本期结余大字 + 入账/扣款 + 走势 */}
      <div className="qz-ledger-hero">
        {/* 唯一视觉中心：当前余额 */}
        <div className="text-center pt-1 pb-4">
          <div className="qz-reward-label">系 统 余 额</div>
          <div className={`qz-ledger-net font-hud tabular-hud ${state.coins < 0 ? 'is-negative' : ''}`}>
            {state.coins < 0 ? '−' : ''}¥{Math.abs(state.coins).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-text-muted mt-1 tracking-[0.18em]">
            连胜 {state.streak} 天 · 已执行 {state.completed} 笔
          </div>
        </div>
        <div className="qz-perf" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2 pt-3">
          <div className="qz-filter" role="tablist" aria-label="账期">
            {PERIOD_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={period === tab.key}
                onClick={() => switchPeriod(tab.key)}
                className={`qz-filter-item ${period === tab.key ? 'is-active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {period !== 'all' && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOffset((o) => o - 1);
                  setEditingId(null);
                }}
                aria-label="上一期"
                className="qz-pager-btn"
              >
                <IconChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={offset >= 0}
                onClick={() => {
                  setOffset((o) => Math.min(0, o + 1));
                  setEditingId(null);
                }}
                aria-label="下一期"
                className="qz-pager-btn"
              >
                <IconChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] text-text-muted tracking-[0.2em]">
              {offset < 0
                ? `${s.label}结余`
                : PERIOD_TABS.find((t) => t.key === period)?.netLabel}
            </div>
            <div
              className={`font-hud tabular-hud text-[22px] font-bold leading-tight ${s.net >= 0 ? 'text-glow' : 'text-negative'}`}
            >
              {s.net >= 0 ? '+' : '−'}¥{Math.abs(s.net).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div className="text-right space-y-1 shrink-0">
            <div className="text-[11px] text-text-muted font-hud tabular-hud tracking-wide">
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
            {offset < 0 && (
              <button
                type="button"
                onClick={() => {
                  setOffset(0);
                  setEditingId(null);
                }}
                className="text-[11px] font-semibold text-glow px-2 py-1 rounded-md bg-primary/12 hover:bg-primary/20 transition-colors"
              >
                回本期
              </button>
            )}
          </div>
        </div>

        <div className="qz-perf" aria-hidden="true" />
        <div className="grid grid-cols-2 pt-3">
          <div className="pr-3 border-r border-dashed border-line">
            <div className="text-[11px] text-text-muted tracking-[0.24em]">入 账</div>
            <div className="font-hud tabular-hud text-lg font-bold text-positive mt-1">
              +¥{s.income}
              <span className="text-[11px] text-text-muted font-medium ml-1.5">{s.incomeCount} 笔</span>
            </div>
          </div>
          <div className="pl-3">
            <div className="text-[11px] text-text-muted tracking-[0.24em]">扣 款</div>
            <div className="font-hud tabular-hud text-lg font-bold text-negative mt-1">
              −¥{s.outcome}
              <span className="text-[11px] text-text-muted font-medium ml-1.5">
                {s.entries.filter((e) => e.amount < 0).length} 笔
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-3.5">
            {s.entries.length > 0 && s.buckets.length > 0 && (
              <div className="pt-3 border-t border-dashed border-line space-y-2">
                <div className="flex items-center justify-between text-[11px] text-text-muted">
                  <span className="tracking-[0.2em]">走 势</span>
                  <span className="inline-flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                      入账
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-negative" />
                      扣款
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
                                className="w-full max-w-[12px] rounded-t-[3px] bg-primary/85"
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
                        className="flex-1 min-w-0 text-center text-[9px] font-hud tabular-hud text-text-muted leading-none whitespace-nowrap overflow-visible"
                      >
                        {showBucketLabel(idx, s.buckets.length) ? b.label : ''}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {!s.entries.length && (
            <div className="text-center text-sm text-text-muted py-6">
              {period === 'all' ? '账本还是空的，去执行页接任务' : `${s.label}还没有记录`}
            </div>
          )}
      </div>

      {/* 票据流水：按条目汇总 / 逐笔明细 */}
      {s.entries.length > 0 && (
        <div className="hud-frame-wrap">
          <div className="hud-frame-body p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="qz-filter" role="tablist" aria-label="流水视图">
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'summary'}
                  onClick={() => {
                    setDetailTab('summary');
                    setEditingId(null);
                    setConfirmDeleteId(null);
                  }}
                  className={`qz-filter-item ${detailTab === 'summary' ? 'is-active' : ''}`}
                >
                  按条目
                  <span className="qz-filter-count font-hud tabular-hud">{allGrouped.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'ledger'}
                  onClick={() => {
                    setDetailTab('ledger');
                    setConfirmDeleteId(null);
                  }}
                  className={`qz-filter-item ${detailTab === 'ledger' ? 'is-active' : ''}`}
                >
                  逐笔流水
                  <span className="qz-filter-count font-hud tabular-hud">{s.entries.length}</span>
                </button>
              </div>

            </div>

            <div className="flex items-center gap-1">
              {FILTER_TABS.map((f) => {
                const active = filter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => {
                      setFilter(f.key);
                      setOpenSwipeId(null);
                      setEditingId(null);
                      setConfirmDeleteId(null);
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs transition-colors ${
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

            {detailTab === 'summary' ? (
              grouped.length === 0 ? (
                <div className="text-center text-xs text-text-muted py-6 border-t border-line">
                  该筛选下暂无记录
                </div>
              ) : (
                <div className="space-y-2.5">
                  {grouped.map((g) => {
                    const pct = Math.max(8, Math.round((Math.abs(g.total) / maxGroupedAbs) * 100));
                    const isPos = g.total >= 0;
                    return (
                      <div key={g.key} className="qz-stub qz-stub-block">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="qz-stub-title truncate">{g.title}</span>
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-panel-bg border border-line text-text-muted font-hud tabular-hud shrink-0">
                              {g.count} 次
                            </span>
                          </div>
                          <span
                            className={`font-hud tabular-hud font-semibold shrink-0 ${
                              isPos ? 'text-positive' : 'text-negative'
                            }`}
                          >
                            {isPos ? '+' : '−'}¥{Math.abs(g.total)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-panel-bg overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isPos ? 'bg-primary/80' : 'bg-negative/75'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="space-y-2.5">

                {filteredEntries.length === 0 ? (
                  <div className="text-center text-xs text-text-muted py-6 border-t border-line">
                    该筛选下暂无记录
                  </div>
                ) : (
                  <div
                    className="space-y-2.5"
                    onClick={() => {
                      if (openSwipeId) setOpenSwipeId(null);
                    }}
                  >
                    {filteredEntries.map((e) => {
                      const rowId = String(e.id);
                      const isExpanded = expandedIds.has(e.id);
                      const swipeActions: SwipeAction[] = [
                        {
                          key: 'edit',
                          label: '编辑',
                          icon: <IconEdit className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                          tone: 'blue',
                          onAction: () => (editingId === e.id ? setEditingId(null) : startEdit(e))
                        },
                        {
                          key: 'delete',
                          label: '撤销',
                          confirmLabel: '确认',
                          icon: <IconTrash className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                          tone: 'red',
                          onAction: () => onDeleteLedger(e.id)
                        }
                      ];
                      return (
                      <div key={e.id}>
                        <SwipeRow
                          id={rowId}
                          isOpen={openSwipeId === rowId}
                          onOpenChange={setOpenSwipeId}
                          actions={swipeActions}
                          roundedClass="rounded-[16px]"
                        >
                          <div
                            role="button"
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            onClick={() => {
                              if (openSwipeId) return;
                              toggleExpand(e.id);
                            }}
                            onKeyDown={(ev) => {
                              if (ev.key === 'Enter' || ev.key === ' ') {
                                ev.preventDefault();
                                if (openSwipeId) {
                                  setOpenSwipeId(null);
                                  return;
                                }
                                toggleExpand(e.id);
                              }
                            }}
                            className={`qz-stub flex ${isExpanded ? 'items-start' : 'items-center'} justify-between gap-2 cursor-pointer`}
                          >
                            <span
                              className={`qz-entry-seal is-sm ${e.amount >= 0 ? '' : 'is-red'}`}
                              aria-hidden="true"
                            >
                              {e.amount >= 0 ? '入' : '扣'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div
                                className={`qz-stub-title ${
                                  isExpanded ? 'whitespace-normal break-words' : 'truncate'
                                }`}
                              >
                                {resolveLedgerEntryTitle(e, state.tasks, state.mistakes)}
                              </div>
                              <div className="text-[11px] text-text-muted font-hud tabular-hud mt-0.5">
                                {e.at}
                              </div>
                            </div>
                            <span
                              className={`qz-stub-reward font-hud tabular-hud ${
                                e.amount >= 0 ? '' : 'is-negative'
                              }`}
                            >
                              {e.amount >= 0 ? '+' : '−'}¥{Math.abs(e.amount)}
                            </span>
                          </div>
                        </SwipeRow>

                        {isExpanded && editingId !== e.id && (
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              onClick={() => startEdit(e)}
                              className="flex-1 min-h-[38px] rounded-xl border border-line-strong bg-panel-sub text-sm font-bold text-text-main"
                            >
                              编辑这笔
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirmDeleteId === e.id) {
                                  setConfirmDeleteId(null);
                                  onDeleteLedger(e.id);
                                } else {
                                  setConfirmDeleteId(e.id);
                                }
                              }}
                              className="flex-1 min-h-[38px] rounded-xl border border-line-strong bg-panel-sub text-sm font-bold text-negative"
                            >
                              {confirmDeleteId === e.id ? '确认撤销' : '撤销这笔'}
                            </button>
                          </div>
                        )}

                        {editingId === e.id && (
                          <form
                            onSubmit={handleEditSubmit}
                            className="mt-2.5 pt-2.5 border-t border-line space-y-2"
                          >
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(ev) => setEditTitle(ev.target.value.slice(0, 36))}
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
                                      ? 'bg-positive text-btn-ink font-bold'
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
                                      ? 'bg-negative text-btn-ink font-bold'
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
                                  max={1000000}
                                  value={editAmount}
                                  onChange={(ev) => setEditAmount(ev.target.value)}
                                  className="w-full bg-transparent text-sm font-hud tabular-hud text-text-main focus:outline-none"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="btn-hud-ghost min-h-[38px] px-2.5 py-1.5 text-xs shrink-0"
                              >
                                取消
                              </button>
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
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
