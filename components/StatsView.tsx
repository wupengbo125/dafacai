'use client';

import { useRef, useState, type FormEvent, type TouchEvent } from 'react';
import { animate, motion, useMotionValue } from 'framer-motion';
import {
  groupLedgerEntries,
  resolveLedgerEntryTitle,
  summarize,
  type HostState,
  type LedgerEntry,
  type ReportPeriod
} from '@/lib/host-domain';
import { IconChevronLeft, IconChevronRight, IconEdit, IconTrash } from '@/components/Icons';
import { SwipeRow, type SwipeAction } from '@/components/SwipeRow';
import { BottomSheet } from '@/components/BottomSheet';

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

  const swipeX = useMotionValue(0);
  const swipeGestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    locked: 'none' | 'horizontal' | 'vertical';
    samples: { x: number; t: number }[];
  }>({
    active: false,
    startX: 0,
    startY: 0,
    locked: 'none',
    samples: []
  });

  const stepOffset = (delta: -1 | 1) => {
    setOffset((o) => Math.min(0, o + delta));
    setEditingId(null);
    setOpenSwipeId(null);
  };

  const handlePeriodTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (period === 'all' || e.touches.length !== 1) return;
    const target = e.target;
    if (
      target instanceof Element &&
      target.closest('[data-swipe-row], input, textarea, select, [role="tablist"]')
    ) {
      swipeGestureRef.current.active = false;
      return;
    }
    const t = e.touches[0];
    swipeX.stop();
    swipeGestureRef.current = {
      active: true,
      startX: t.clientX,
      startY: t.clientY,
      locked: 'none',
      samples: [{ x: t.clientX, t: performance.now() }]
    };
  };

  const handlePeriodTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const g = swipeGestureRef.current;
    if (!g.active || period === 'all' || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - g.startX;
    const dy = t.clientY - g.startY;

    if (g.locked === 'none') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        g.locked = 'vertical';
        return;
      }
      g.locked = 'horizontal';
    }

    if (g.locked !== 'horizontal') return;
    const now = performance.now();
    g.samples.push({ x: t.clientX, t: now });
    if (g.samples.length > 6) g.samples.shift();

    if (dx < 0 && offset >= 0) {
      swipeX.set(Math.max(-28, dx * 0.16));
    } else {
      swipeX.set(Math.max(-72, Math.min(72, dx * 0.45)));
    }
  };

  const handlePeriodTouchEnd = () => {
    const g = swipeGestureRef.current;
    if (!g.active) return;
    g.active = false;
    if (g.locked !== 'horizontal') return;

    const samples = g.samples;
    let vx = 0;
    if (samples.length >= 2) {
      const last = samples[samples.length - 1];
      let first = samples[0];
      for (let i = samples.length - 2; i >= 0; i--) {
        if (last.t - samples[i].t >= 45) {
          first = samples[i];
          break;
        }
      }
      const dt = Math.max(1, last.t - first.t);
      vx = ((last.x - first.x) / dt) * 1000;
    }
    const rawDx = samples.length ? samples[samples.length - 1].x - g.startX : 0;

    if (rawDx > 44 || vx > 260) {
      stepOffset(-1);
      swipeX.set(-18);
    } else if ((rawDx < -44 || vx < -260) && offset < 0) {
      stepOffset(1);
      swipeX.set(18);
    }

    animate(swipeX, 0, {
      type: 'spring',
      stiffness: 460,
      damping: 32,
      mass: 0.7
    });
  };

  const switchPeriod = (next: ReportPeriod) => {
    setPeriod(next);
    setOffset(0);
    setFilter('all');
    setEditingId(null);
    setOpenSwipeId(null);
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
    const val = Math.floor(raw);
    if (!Number.isFinite(raw) || val < 1) return;
    onEditLedger(
      editingId,
      editTitle.trim() || (editSign > 0 ? '加钱' : '扣钱'),
      editSign * val
    );
    setEditingId(null);
  };

  return (
    <div
      className="space-y-3 touch-pan-y"
      onTouchStart={handlePeriodTouchStart}
      onTouchMove={handlePeriodTouchMove}
      onTouchEnd={handlePeriodTouchEnd}
      onTouchCancel={handlePeriodTouchEnd}
    >
      {/* 账册票据头：本期结余大字 + 入账/扣款 + 走势 */}
      <div className="qz-ledger-hero">
        <div className="flex items-center justify-between gap-2">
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
                onClick={() => stepOffset(-1)}
                aria-label="上一期"
                className="qz-pager-btn"
              >
                <IconChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={offset >= 0}
                onClick={() => stepOffset(1)}
                aria-label="下一期"
                className="qz-pager-btn"
              >
                <IconChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <motion.div style={{ x: swipeX }} className="will-change-transform">
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] text-text-muted tracking-[0.2em]">
              {offset < 0
                ? `${s.label}结余`
                : PERIOD_TABS.find((t) => t.key === period)?.netLabel}
            </div>
            <div
              className={`font-hud tabular-hud text-[22px] font-bold leading-tight ${s.net > 0 ? 'text-positive' : s.net < 0 ? 'text-negative' : 'text-text-main'}`}
            >
              {s.net === 0 ? '¥0' : `${s.net > 0 ? '+' : '−'}¥${Math.abs(Math.round(s.net)).toLocaleString('zh-CN')}`}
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
                {s.prevLabel} {s.netDelta === 0 ? '持平' : `${s.netDelta > 0 ? '+' : '−'}¥${Math.abs(Math.round(s.netDelta)).toLocaleString('zh-CN')}`}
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
          <div className="pr-3 border-r border-line">
            <div className="text-[11px] text-text-muted tracking-[0.24em]">入 账</div>
            <div className="font-hud tabular-hud text-lg font-bold text-positive mt-1">
              {s.income > 0 ? `+¥${Math.round(s.income).toLocaleString('zh-CN')}` : '¥0'}
              <span className="text-[11px] text-text-muted font-medium ml-1.5">{s.incomeCount} 笔</span>
            </div>
          </div>
          <div className="pl-3">
            <div className="text-[11px] text-text-muted tracking-[0.24em]">扣 款</div>
            <div className="font-hud tabular-hud text-lg font-bold text-negative mt-1">
              {s.outcome > 0 ? `−¥${Math.round(s.outcome).toLocaleString('zh-CN')}` : '¥0'}
              <span className="text-[11px] text-text-muted font-medium ml-1.5">
                {s.entries.filter((e) => e.amount < 0).length} 笔
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-3.5">
            {s.entries.length > 0 && s.buckets.length > 0 && (
              <div className="pt-3 border-t border-line space-y-2">
                <div className="flex items-center justify-between text-[11px] text-text-muted">
                  <span className="tracking-[0.2em]">走 势</span>
                  <span className="inline-flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--positive)" }} />
                      入账
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--negative)" }} />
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
                                className="w-full max-w-[12px] rounded-t-[3px]"
                                style={{ height: `${upPct}%`, backgroundColor: "var(--positive)" }}
                              />
                            )}
                          </div>
                          <div className="w-full h-px bg-line" />
                          <div className="w-full h-7 flex items-start justify-center">
                            {downPct > 0 && (
                              <div
                                className="w-full max-w-[12px] rounded-b-[2px]"
                                style={{ height: `${downPct}%`, backgroundColor: "var(--negative)" }}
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
                        className="flex-1 min-w-0 text-center text-[11px] font-hud tabular-hud text-text-muted leading-none whitespace-nowrap overflow-visible"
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
              {period === 'all' ? '账本还是空的，去执行页接任务' : `${s.label} 还没有记录`}
            </div>
          )}
        </motion.div>
      </div>

      {/* 票据流水：按条目汇总 / 逐笔明细 */}
      {s.entries.length > 0 && (
        <div className="hud-frame-wrap">
          <div className="hud-frame-body p-4 space-y-3">
            <div>
              <div className="qz-filter qz-filter-2" role="tablist" aria-label="流水视图">
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'summary'}
                  onClick={() => {
                    setDetailTab('summary');
                    setEditingId(null);
                  }}
                  className={`qz-filter-item ${detailTab === 'summary' ? 'is-active' : ''}`}
                >
                  按条目
                  <span className="qz-filter-count font-hud tabular-hud">{grouped.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'ledger'}
                  onClick={() => {
                    setDetailTab('ledger');
                  }}
                  className={`qz-filter-item ${detailTab === 'ledger' ? 'is-active' : ''}`}
                >
                  逐笔流水
                  <span className="qz-filter-count font-hud tabular-hud">{filteredEntries.length}</span>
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
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs transition-colors ${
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
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: isPos ? 'var(--positive)' : 'var(--negative)' }}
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
                      const swipeActions: SwipeAction[] = [
                        {
                          key: 'edit',
                          label: '编辑',
                          icon: <IconEdit className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                          tone: 'blue',
                          onAction: () => startEdit(e)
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
                          <div className="qz-stub flex items-center justify-between gap-2">
                            <span
                              className={`qz-entry-seal is-sm ${e.amount >= 0 ? 'is-positive' : 'is-red'}`}
                              aria-hidden="true"
                            >
                              {e.amount >= 0 ? '入' : '扣'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="qz-stub-title truncate">
                                {resolveLedgerEntryTitle(e, state.tasks, state.mistakes)}
                              </div>
                              <div className="text-[11px] text-text-muted font-hud tabular-hud mt-0.5">
                                {e.at}
                              </div>
                            </div>
                            <span
                              className={`qz-stub-reward font-hud tabular-hud ${
                                e.amount > 0 ? 'is-positive' : e.amount < 0 ? 'is-negative' : 'text-text-muted'
                              }`}
                            >
                              {e.amount > 0 ? '+' : e.amount < 0 ? '−' : ''}¥{Math.round(Math.abs(e.amount)).toLocaleString('zh-CN')}
                            </span>
                          </div>
                        </SwipeRow>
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

      {editingId !== null && (
        <BottomSheet title="编辑账目" onClose={() => setEditingId(null)}>
          <form onSubmit={handleEditSubmit} className="space-y-3 pb-2">
            <input
              type="text"
              value={editTitle}
              onChange={(ev) => setEditTitle(ev.target.value.slice(0, 36))}
              placeholder="名称"
              aria-label="账目名称"
              className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
            />
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-panel-sub border border-line-strong rounded-xl p-1 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setEditSign(1)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg transition-colors ${
                    editSign > 0
                      ? 'bg-positive text-btn-ink font-bold'
                      : 'text-text-muted'
                  }`}
                >
                  + 入账
                </button>
                <button
                  type="button"
                  onClick={() => setEditSign(-1)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg transition-colors ${
                    editSign < 0
                      ? 'bg-negative text-btn-ink font-bold'
                      : 'text-text-muted'
                  }`}
                >
                  − 扣款
                </button>
              </div>
              <div className="flex-1 flex items-center gap-1.5 bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 focus-within:border-primary">
                <span className="text-primary font-bold text-sm shrink-0">¥</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="金额（整数元）"
                  value={editAmount}
                  onChange={(ev) => setEditAmount(ev.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full min-w-0 bg-transparent text-sm font-hud tabular-hud text-text-main focus:outline-none"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="btn-hud-ghost flex-1 min-h-[42px] text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="submit"
                className="btn-hud-primary flex-1 min-h-[42px] text-xs font-semibold"
              >
                保存
              </button>
            </div>
          </form>
        </BottomSheet>
      )}
    </div>
  );
}
