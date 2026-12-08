'use client';

import { useState, type FormEvent } from 'react';
import { todayStr, type MistakeItem } from '@/lib/host-data';

export interface LastMistakeUndo {
  entryId: number;
  mistakeId: number;
  title: string;
  cost: number;
}

interface MistakeViewProps {
  mistakes: MistakeItem[];
  lastUndo: LastMistakeUndo | null;
  onTrigger: (id: number) => void;
  onUndo: () => void;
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
  lastUndo,
  onTrigger,
  onUndo,
  onAdd,
  onEdit,
  onDelete
}: MistakeViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState('20');
  const [managing, setManaging] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCost, setEditCost] = useState('20');

  const today = todayStr();
  const todayHits = mistakes.reduce(
    (sum, m) => sum + (m.todayDate === today ? m.todayCount || 0 : 0),
    0
  );
  const todayCost = mistakes.reduce(
    (sum, m) => sum + (m.todayDate === today ? (m.todayCount || 0) * m.cost : 0),
    0
  );

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    onAdd(clean, toInt(cost, 1, 5000, 20));
    setTitle('');
    setCost('20');
    setShowForm(false);
  };

  const startEdit = (item: MistakeItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCost(String(item.cost));
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (editingId === null || !editTitle.trim()) return;
    onEdit(editingId, editTitle.trim(), toInt(editCost, 1, 5000, 20));
    setEditingId(null);
  };

  return (
    <section className="space-y-3">
      <div className="hud-frame-wrap">
        <div className="hud-frame-body p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-rose-300">犯错扣款</h2>
              <div className="text-[11px] text-text-muted font-hud tabular-hud mt-0.5">
                今日 {todayHits} 次 · −¥{todayCost}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {mistakes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setManaging((v) => !v);
                    setEditingId(null);
                  }}
                  className={`btn-hud-ghost px-2.5 py-1.5 text-xs font-bold ${
                    managing ? 'border-primary text-glow' : ''
                  }`}
                >
                  {managing ? '完成' : '管理'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="btn-hud-ghost px-3 py-1.5 text-xs font-bold"
              >
                {showForm ? '收起' : '＋ 新增'}
              </button>
            </div>
          </div>

          {lastUndo && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-400/35 text-xs">
              <span className="text-rose-200 truncate">
                刚扣：<b>{lastUndo.title}</b> −¥{lastUndo.cost}
              </span>
              <button
                type="button"
                onClick={onUndo}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-text-main font-bold text-[11px] transition-colors"
              >
                撤销
              </button>
            </div>
          )}

          {showForm && (
            <form
              onSubmit={handleAddSubmit}
              className="p-3 rounded-xl bg-black/50 border border-rose-400/40 space-y-2.5"
            >
              <input
                type="text"
                required
                maxLength={30}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="犯错项（如：刷短剧 / 晚睡）"
                className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-rose-400"
              />
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1.5 bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 focus-within:border-rose-400">
                  <span className="text-rose-300 font-black text-xs shrink-0">−¥</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={5000}
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    placeholder="20"
                    className="w-full bg-transparent text-xs font-hud tabular-hud text-text-main focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-black transition-colors shrink-0"
                >
                  保存
                </button>
              </div>
            </form>
          )}

          {!mistakes.length ? (
            <div className="text-center text-xs text-text-muted py-10">
              暂无常用犯错，点右上角「＋ 新增」添加
            </div>
          ) : (
            <div className="space-y-2">
              {mistakes.map((item) => {
                const countToday = item.todayDate === today ? item.todayCount || 0 : 0;
                const total = item.totalCount || 0;
                return (
                  <div key={item.id} className="hud-subcard p-3">
                    {managing ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-text-main truncate">{item.title}</div>
                          <div className="text-[11px] text-rose-300 font-hud tabular-hud mt-0.5">
                            −¥{item.cost} · 累计 {total} 次
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              editingId === item.id ? setEditingId(null) : startEdit(item)
                            }
                            className="btn-hud-ghost min-h-[30px] px-2.5 py-1 text-[11px]"
                          >
                            {editingId === item.id ? '收起' : '编辑'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item.id)}
                            className="min-h-[30px] px-2.5 py-1 text-[11px] rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20 transition-colors"
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onTrigger(item.id)}
                        className="w-full flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-text-main truncate">{item.title}</div>
                          <div className="text-[11px] text-text-muted font-hud tabular-hud mt-0.5">
                            今日 {countToday} 次 · 累计 {total} 次
                          </div>
                        </div>
                        <span className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-300 font-hud tabular-hud text-sm font-black">
                          −¥{item.cost}
                        </span>
                      </button>
                    )}

                    {managing && editingId === item.id && (
                      <form
                        onSubmit={handleEditSubmit}
                        className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2"
                      >
                        <input
                          type="text"
                          required
                          maxLength={30}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-text-main focus:outline-none focus:border-rose-400"
                        />
                        <div className="flex items-center gap-2">
                          <div className="flex-1 flex items-center gap-1.5 bg-black/65 border border-white/15 rounded-lg px-2.5 py-1.5 focus-within:border-rose-400">
                            <span className="text-rose-300 font-black text-xs shrink-0">−¥</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={5000}
                              value={editCost}
                              onChange={(e) => setEditCost(e.target.value)}
                              className="w-full bg-transparent text-xs font-hud tabular-hud text-text-main focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            className="px-4 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-black transition-colors shrink-0"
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
      </div>
    </section>
  );
}
