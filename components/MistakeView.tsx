'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  deriveMistakeLedgerStats,
  isSystemMistake,
  type LedgerEntry,
  type MistakeItem
} from '@/lib/host-domain';
import { IconEdit, IconPlus, IconTrash } from '@/components/Icons';
import { BottomSheet } from '@/components/BottomSheet';
import { SwipeRow, type SwipeAction } from '@/components/SwipeRow';

interface MistakeViewProps {
  mistakes: MistakeItem[];
  ledger: LedgerEntry[];
  onTrigger: (id: number) => void;
  onAdd: (title: string, cost: number) => void;
  onEdit: (id: number, title: string, cost: number) => void;
  onDelete: (id: number) => void;
}

function toInt(raw: string, min: number, max: number, fallback: number): number {
  const n = parseInt(raw, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function MistakeView({
  mistakes,
  ledger,
  onTrigger,
  onAdd,
  onEdit,
  onDelete
}: MistakeViewProps) {
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCost, setFormCost] = useState('20');
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (modalMode !== 'add' || typeof window === 'undefined') return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    const id = window.requestAnimationFrame(() => {
      titleInputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [modalMode]);

  const { byId: statsById, todayHits, todayCost } = deriveMistakeLedgerStats(mistakes, ledger);

  const openAddModal = () => {
    setOpenSwipeId(null);
    setEditingId(null);
    setFormTitle('');
    setFormCost('20');
    setModalMode('add');
  };

  const openEditModal = (item: MistakeItem) => {
    if (isSystemMistake(item)) return;
    setOpenSwipeId(null);
    setEditingId(item.id);
    setFormTitle(item.title);
    setFormCost(String(item.cost));
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingId(null);
  };

  const handleModalSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = formTitle.trim();
    if (!clean) return;
    const val = toInt(formCost, 1, 5000, 20);
    if (modalMode === 'edit' && editingId !== null) {
      onEdit(editingId, clean, val);
    } else if (modalMode === 'add') {
      onAdd(clean, val);
    }
    closeModal();
  };

  return (
    <>
      <div className="space-y-3">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-text-muted font-hud tabular-hud">
              今日记过 {todayHits} 次 · 已扣 −¥{todayCost}
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="btn-hud-primary shrink-0 min-h-[40px] px-3.5 flex items-center gap-1 text-[13px] font-semibold active:scale-95 transition"
              aria-label="新增违纪项"
              title="新增违纪项"
            >
              <IconPlus className="w-4 h-4" strokeWidth={2.2} />
              新增
            </button>
          </div>

          {!mistakes.length ? (
            <div className="text-center text-sm text-text-muted py-10">
              暂无违纪项，点右上角「新增」添加
            </div>
          ) : (
            <div
              className="space-y-2.5"
              onClick={() => {
                if (openSwipeId) setOpenSwipeId(null);
              }}
            >
              {mistakes.map((item) => {
                const rowId = String(item.id);
                const itemStats = statsById.get(item.id);
                const countToday = itemStats?.todayCount ?? 0;
                const total = itemStats?.totalCount ?? 0;
                if (isSystemMistake(item)) {
                  return (
                    <div key={item.id}>
                      <div className="qz-stub flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="qz-stub-title truncate">
                              {item.title}
                            </span>
                            <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-panel-sub border border-line text-[10px] font-medium text-text-muted leading-none">
                              系统自动
                            </span>
                          </div>
                          <div className="text-xs text-text-muted font-hud tabular-hud mt-0.5">
                            今日 {countToday} 次 · 累计 {total} 次
                          </div>
                        </div>
                        <span
                          aria-label={`系统自动扣除 ¥${item.cost}`}
                          className="qz-deduct-btn is-auto font-hud tabular-hud"
                        >
                          −¥{item.cost}
                        </span>
                      </div>
                    </div>
                  );
                }
                const swipeActions: SwipeAction[] = [
                  {
                    key: 'edit',
                    label: '编辑',
                    icon: <IconEdit className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                    tone: 'blue',
                    onAction: () => openEditModal(item)
                  },
                  {
                    key: 'delete',
                    label: '删除',
                    confirmLabel: '确认',
                    icon: <IconTrash className="w-[15px] h-[15px]" strokeWidth={2.1} />,
                    tone: 'red',
                    onAction: () => onDelete(item.id)
                  }
                ];
                return (
                  <div key={item.id}>
                    <SwipeRow
                      id={rowId}
                      isOpen={openSwipeId === rowId}
                      onOpenChange={setOpenSwipeId}
                      actions={swipeActions}
                      roundedClass="rounded-[16px]"
                    >
                      <div className="qz-stub flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="qz-stub-title truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-text-muted font-hud tabular-hud mt-0.5">
                            今日 {countToday} 次 · 累计 {total} 次
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTrigger(item.id);
                          }}
                          className={`qz-deduct-btn font-hud tabular-hud ${
                            openSwipeId === rowId ? 'opacity-0 pointer-events-none' : ''
                          }`}
                        >
                          −¥{item.cost}
                        </button>
                      </div>
                    </SwipeRow>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {modalMode && (
        <BottomSheet
          title={modalMode === 'edit' ? '编辑违纪项' : '新增违纪项'}
          onClose={closeModal}
        >
            <form onSubmit={handleModalSubmit} className="space-y-3 pb-2">

              <input
                ref={titleInputRef}
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value.slice(0, 30))}
                placeholder="违纪项名称（如：刷短剧）"
                className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
              />

              <div className="flex items-center gap-2 bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 focus-within:border-primary">
                <span className="text-negative font-bold text-sm shrink-0">−¥</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={5000}
                  value={formCost}
                  onChange={(e) => setFormCost(e.target.value)}
                  className="w-full bg-transparent text-sm font-hud tabular-hud text-text-main focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  className="btn-hud-ghost flex-1 min-h-[40px] text-xs font-semibold"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={!formTitle.trim()}
                  className={`btn-hud-primary flex-1 min-h-[40px] text-xs ${
                    !formTitle.trim() ? 'opacity-40 cursor-not-allowed' : ''
                  }`}
                >
                  {modalMode === 'edit' ? '保存' : '添加'}
                </button>
              </div>
            </form>
        </BottomSheet>
      )}
    </>
  );
}
