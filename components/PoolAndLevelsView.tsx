'use client';

import { useState, type FormEvent } from 'react';
import {
  CATEGORY_META,
  LEVELS,
  type HostState,
  type TaskCategory
} from '@/lib/host-data';

export type PoolSubtab = 'tasks' | 'levels';

interface PoolAndLevelsViewProps {
  state: HostState;
  subtab: PoolSubtab;
  onChangeSubtab: (subtab: PoolSubtab) => void;
  onAddCustomTask: (payload: {
    title: string;
    desc: string;
    cat: TaskCategory;
    val: number;
  }) => void;
  onLockTask: (id: number) => void;
  onDeleteTask: (id: number) => void;
  onOpenSettings: () => void;
}

export function PoolAndLevelsView({
  state,
  subtab,
  onChangeSubtab,
  onAddCustomTask,
  onLockTask,
  onDeleteTask,
  onOpenSettings
}: PoolAndLevelsViewProps) {
  const [filterCat, setFilterCat] = useState<'all' | TaskCategory>('all');
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState<TaskCategory>('wealth');
  const [val, setVal] = useState(5);

  const items = state.tasks.filter((t) => filterCat === 'all' || t.cat === filterCat);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddCustomTask({
      title: trimmed,
      desc: desc.trim(),
      cat,
      val: Math.max(1, Math.min(30, val || 5))
    });
    setTitle('');
    setDesc('');
    setShowNewForm(false);
  };

  return (
    <section className="space-y-3">
      {/* 顶部子视图切换 */}
      <div className="grid grid-cols-2 gap-2 bg-black/50 p-1 rounded-xl border border-white/10">
        <button
          type="button"
          onClick={() => onChangeSubtab('tasks')}
          className={`min-h-[38px] py-2 rounded-lg text-xs transition-all ${
            subtab === 'tasks'
              ? 'font-black bg-primary text-[#07090e]'
              : 'font-bold text-text-sub hover:text-text-main'
          }`}
        >
          任务库管理 (<span className="font-hud tabular-hud">{state.tasks.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('levels')}
          className={`min-h-[38px] py-2 rounded-lg text-xs transition-all ${
            subtab === 'levels'
              ? 'font-black bg-primary text-[#07090e]'
              : 'font-bold text-text-sub hover:text-text-main'
          }`}
        >
          十阶逆袭等级体系
        </button>
      </div>

      {subtab === 'tasks' ? (
        <div className="hud-frame-wrap">
          <div className="hud-frame-body p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-glow">系统备用任务池</h2>
                <p className="text-[11px] text-text-muted">「当前指令」页每次仅从本池抽取 1 条发放</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewForm((prev) => !prev)}
                className="btn-hud-ghost px-3 py-1.5 text-xs font-bold shrink-0"
              >
                {showNewForm ? '收起' : '＋ 新增任务'}
              </button>
            </div>

            {showNewForm && (
              <form
                onSubmit={handleSubmit}
                className="p-3 rounded-xl bg-black/50 border border-primary/40 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  maxLength={36}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="任务名称（如：完成核心接口联调并上线）"
                  className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="具体行动描述（选填）"
                  className="w-full bg-black/65 border border-white/15 rounded-lg px-3 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={cat}
                    onChange={(e) => setCat(e.target.value as TaskCategory)}
                    className={`${
                      cat === 'life' ? 'col-span-2' : 'col-span-3'
                    } bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-text-main focus:outline-none focus:border-primary`}
                  >
                    <option value="wealth">项目破局</option>
                    <option value="health">体能重塑</option>
                    <option value="life">生活打理</option>
                  </select>
                  {cat === 'life' && (
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={val}
                        onChange={(e) => setVal(parseInt(e.target.value, 10) || 5)}
                        required
                        className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 pr-7 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-text-muted">
                        %
                      </span>
                    </div>
                  )}
                </div>
                <button type="submit" className="btn-hud-primary w-full py-2 text-xs">
                  录入系统任务库
                </button>
              </form>
            )}

            <div className="grid grid-cols-4 gap-1.5 text-[11px]">
              {(
                [
                  { key: 'all', label: '全部' },
                  { key: 'wealth', label: '项目破局' },
                  { key: 'health', label: '体能重塑' },
                  { key: 'life', label: '生活打理' }
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilterCat(item.key)}
                  className={`min-h-[34px] py-1.5 rounded-lg transition-colors ${
                    filterCat === item.key
                      ? 'font-bold bg-primary text-[#07090e]'
                      : 'font-medium bg-white/5 text-text-sub hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
              {!items.length ? (
                <div className="text-center text-xs text-text-muted py-8">该分类下暂无任务</div>
              ) : (
                items.map((task) => {
                  const meta = CATEGORY_META[task.cat];
                  const isCurrent = task.id === state.currentTaskId;
                  return (
                    <div key={task.id} className="hud-subcard p-3">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span
                              className="text-[11px] px-1.5 py-0.5 rounded border font-medium"
                              style={{
                                color: meta.colorVar,
                                borderColor: `color-mix(in srgb, ${meta.fallbackHex} 45%, transparent)`,
                                backgroundColor: `color-mix(in srgb, ${meta.fallbackHex} 12%, transparent)`
                              }}
                            >
                              {meta.label}
                            </span>
                            {isCurrent && (
                              <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/55 text-emerald-300 font-bold">
                                当前指令
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-text-main leading-snug line-clamp-2">
                            {task.title}
                          </div>
                          <div className="text-[11px] text-text-muted mt-1 font-hud tabular-hud">
                            {task.cat === 'life' ? `生活秩序 +${task.days}%` : '破局 +1 次'} / +{task.exp} EXP
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col gap-1.5">
                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => onLockTask(task.id)}
                            className={`btn-hud-ghost min-h-[30px] px-2.5 py-1 text-[11px] ${
                              isCurrent ? 'opacity-40 cursor-default' : ''
                            }`}
                          >
                            锁定
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            className="min-h-[30px] px-2.5 py-1 text-[11px] rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20 transition-colors"
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={onOpenSettings}
                className="btn-hud-ghost px-3 py-1.5 text-xs font-bold"
              >
                ⚙ 设置
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="hud-frame-wrap">
          <div className="hud-frame-body p-4 space-y-2.5">
            <div>
              <h2 className="text-sm font-black text-glow">现实逆袭 · 十阶晋升序列</h2>
              <p className="text-[11px] text-text-muted">每晋升 1 级自动奖励 2 点五维自由属性点</p>
            </div>
            <div className="space-y-2 max-h-[58vh] overflow-y-auto pr-1">
              {LEVELS.map((l) => {
                const active = state.level === l.lv;
                const passed = state.level > l.lv;
                const color = active ? 'var(--primary-bright)' : passed ? '#34d399' : 'var(--text-muted)';
                return (
                  <div
                    key={l.lv}
                    className={`hud-subcard p-3 ${
                      active ? 'border-primary/70 shadow-[0_0_16px_rgba(var(--primary-rgb),0.18)]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-hud tabular-hud font-black text-sm"
                          style={{
                            color,
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.14)'
                          }}
                        >
                          {String(l.lv).padStart(2, '0')}
                        </div>
                        <div className="min-w-0">
                          <div
                            className="text-xs font-black truncate"
                            style={{ color: active ? 'var(--primary-bright)' : 'var(--text-sub)' }}
                          >
                            {l.title}
                          </div>
                          <div className="text-[11px] text-text-muted leading-tight">{l.desc}</div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-hud tabular-hud text-[11px]" style={{ color }}>
                          {l.need} EXP
                        </div>
                        <div className="text-[11px] text-text-muted">
                          {active ? '当前阶位' : passed ? '已突破' : '未解锁'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
