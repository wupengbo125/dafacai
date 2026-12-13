'use client';

import { useState, type FormEvent } from 'react';
import { todayStr, type MistakeItem } from '@/lib/host-data';
import { IconClose, IconEdit, IconPlus, IconTrash } from '@/components/Icons';
import { SwipeRow, type SwipeAction } from '@/components/SwipeRow';

interface MistakeViewProps {
  mistakes: MistakeItem[];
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
  onTrigger,
  onAdd,
  onEdit,
  onDelete
}: MistakeViewProps) {
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [desktopConfirmId, setDesktopConfirmId] = useState<number | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCost, setFormCost] = useState('20');

  const today = todayStr();
  const todayHits = mistakes.reduce(
    (sum, m) => sum + (m.todayDate === today ? m.todayCount || 0 : 0),
    0
  );
  const todayCost = mistakes.reduce(
    (sum, m) => sum + (m.todayDate === today ? (m.todayCount || 0) * m.cost : 0),
    0
  );

  const openAddModal = () => {
    setOpenSwipeId(null);
    setDesktopConfirmId(null);
    setEditingId(null);
    setFormTitle('');
    setFormCost('20');
    setModalMode('add');
  };

  const openEditModal = (item: MistakeItem) => {
    setOpenSwipeId(null);
    setDesktopConfirmId(null);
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
      <div className="hud-frame-wrap">
        <div className="hud-frame-body p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-1">
            <div>
              <h2 className="text-sm font-bold text-glow">违纪项</h2>
              <div className="text-xs text-text-muted font-hud tabular-hud mt-0.5">
                今日 {todayHits} 次 · −¥{todayCost}
              </div>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="w-7 h-7 -mr-1 rounded-full flex items-center justify-center shrink-0 text-glow hover:bg-panel-sub active:scale-90 transition"
              aria-label="新增违纪项"
              title="新增违纪项"
            >
              <IconPlus className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>

          {!mistakes.length ? (
            <div className="text-center text-sm text-text-muted py-10">
              暂无违纪项，点右上角「+」添加
            </div>
          ) : (
            <div
              className="divide-y divide-line"
              onClick={() => {
                if (openSwipeId) setOpenSwipeId(null);
                if (desktopConfirmId !== null) setDesktopConfirmId(null);
              }}
            >
              {mistakes.map((item) => {
                const rowId = String(item.id);
                const countToday = item.todayDate === today ? item.todayCount || 0 : 0;
                const total = item.totalCount || 0;
                const isDesktopConfirming = desktopConfirmId === item.id;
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
                  <div key={item.id} className="py-1 first:pt-0 last:pb-0">
                    <SwipeRow
                      id={rowId}
                      isOpen={openSwipeId === rowId}
                      onOpenChange={setOpenSwipeId}
                      actions={swipeActions}
                      roundedClass="rounded-[14px]"
                      desktopActions={
                        <div className="hidden md:flex items-center gap-1 pl-2 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(item);
                            }}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-text-muted hover:text-glow hover:bg-panel-sub transition"
                            title="编辑"
                            aria-label="编辑"
                          >
                            <IconEdit className="w-3.5 h-3.5" strokeWidth={2} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isDesktopConfirming) {
                                setDesktopConfirmId(null);
                                onDelete(item.id);
                              } else {
                                setDesktopConfirmId(item.id);
                              }
                            }}
                            onMouseLeave={() => {
                              if (isDesktopConfirming) setDesktopConfirmId(null);
                            }}
                            className={`h-7 rounded-full flex items-center justify-center transition ${
                              isDesktopConfirming
                                ? 'px-2 bg-[#FF3B30] text-white text-[11px] font-semibold'
                                : 'w-7 text-text-muted hover:text-negative hover:bg-negative-soft'
                            }`}
                            title={isDesktopConfirming ? '再次点击确认删除' : '删除'}
                            aria-label={isDesktopConfirming ? '再次点击确认删除' : '删除'}
                          >
                            {isDesktopConfirming ? (
                              '确认'
                            ) : (
                              <IconTrash className="w-3.5 h-3.5" strokeWidth={2} />
                            )}
                          </button>
                        </div>
                      }
                    >
                      <div className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-text-main truncate">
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
                          className="shrink-0 min-h-[38px] px-3.5 rounded-xl bg-negative-soft border border-negative-line text-negative hover:opacity-85 active:scale-[0.98] transition-all font-hud tabular-hud text-sm font-bold"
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md"
          onClick={closeModal}
        >
          <div
            className="hud-frame-wrap hud-frame-strong w-full max-w-[360px] animate-modal-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleModalSubmit} className="hud-frame-body p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-glow">
                  {modalMode === 'edit' ? '编辑违纪项' : '新增违纪项'}
                </span>
                <button
                  type="button"
                  onClick={closeModal}
                  className="btn-hud-ghost w-8 h-8 flex items-center justify-center"
                  aria-label="关闭弹窗"
                >
                  <IconClose className="w-4 h-4" />
                </button>
              </div>

              <input
                type="text"
                required
                autoFocus
                maxLength={30}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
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
          </div>
        </div>
      )}
    </>
  );
}
