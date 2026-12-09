'use client';

import { useState, type FormEvent } from 'react';
import { todayStr, type MistakeItem } from '@/lib/host-data';
import { IconPlus } from '@/components/Icons';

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
            onClick={() => {
              setManaging((v) => !v);
              setEditingId(null);
            }}
            className={`btn-hud-ghost min-h-[36px] px-3 py-1.5 text-xs font-semibold shrink-0 ${
              managing ? 'border-primary text-glow' : ''
            }`}
          >
            {managing ? '完成' : '管理'}
          </button>
        </div>

        {!mistakes.length && !managing ? (
          <div className="text-center text-sm text-text-muted py-10">
            暂无违纪项，点右上角「管理」添加
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {mistakes.map((item) => {
              const countToday = item.todayDate === today ? item.todayCount || 0 : 0;
              const total = item.totalCount || 0;
              return (
                <div key={item.id} className="py-3 first:pt-1 last:pb-1">
                  {managing ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-text-main truncate">{item.title}</div>
                        <div className="text-xs text-rose-300 font-hud tabular-hud mt-0.5">
                          −¥{item.cost} · 累计 {total} 次
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            editingId === item.id ? setEditingId(null) : startEdit(item)
                          }
                          className="btn-hud-ghost min-h-[36px] px-3 py-1 text-xs"
                        >
                          {editingId === item.id ? '收起' : '编辑'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          className="min-h-[36px] px-3 py-1 text-xs rounded-lg bg-rose-500/10 border border-rose-400/30 text-rose-300 hover:bg-rose-500/20 transition-colors"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-text-main truncate">{item.title}</div>
                        <div className="text-xs text-text-muted font-hud tabular-hud mt-0.5">
                          今日 {countToday} 次 · 累计 {total} 次
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTrigger(item.id)}
                        className="shrink-0 min-h-[40px] px-3.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-300 hover:bg-rose-500/25 active:scale-[0.98] transition-all font-hud tabular-hud text-sm font-bold"
                      >
                        −¥{item.cost}
                      </button>
                    </div>
                  )}

                  {managing && editingId === item.id && (
                    <form
                      onSubmit={handleEditSubmit}
                      className="mt-3 pt-3 border-t border-white/[0.07] space-y-2.5"
                    >
                      <input
                        type="text"
                        required
                        maxLength={30}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
                      />
                      <div className="flex items-center gap-2">
                        <div className="flex-1 flex items-center gap-1.5 bg-black/40 border border-white/15 rounded-xl px-3 py-2 focus-within:border-primary">
                          <span className="text-rose-300 font-bold text-sm shrink-0">−¥</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={5000}
                            value={editCost}
                            onChange={(e) => setEditCost(e.target.value)}
                            className="w-full bg-transparent text-sm font-hud tabular-hud text-text-main focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn-hud-primary min-h-[40px] px-4 py-2 text-xs shrink-0"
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

        {managing && (
          <form
            onSubmit={handleAddSubmit}
            className="pt-3 border-t border-white/[0.08] flex items-center gap-2"
          >
            <input
              type="text"
              required
              maxLength={30}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="新增违纪项（如：刷短剧）"
              className="flex-1 min-w-0 bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
            />
            <div className="w-24 shrink-0 flex items-center gap-1 bg-black/40 border border-white/15 rounded-xl px-2.5 py-2.5 focus-within:border-primary">
              <span className="text-rose-300 font-bold text-xs">−¥</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={5000}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full min-w-0 bg-transparent text-sm font-hud tabular-hud text-text-main focus:outline-none"
              />
            </div>
            <button
              type="submit"
              aria-label="添加违纪项"
              className="btn-hud-primary min-h-[42px] px-3.5 flex items-center justify-center shrink-0"
            >
              <IconPlus className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
