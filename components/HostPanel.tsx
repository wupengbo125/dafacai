'use client';

import { useState } from 'react';
import { CONFIG, STAT_META, getLevelInfo, type HostState, type StatKey } from '@/lib/host-data';

interface HostPanelProps {
  state: HostState;
  onSaveName: (name: string) => void;
  onOpenLevels: () => void;
  onGoalAdd: () => void;
  onOpenSettings: () => void;
  onAllocatePoint: (key: StatKey) => void;
}

export function HostPanel({
  state,
  onSaveName,
  onOpenLevels,
  onGoalAdd,
  onOpenSettings,
  onAllocatePoint
}: HostPanelProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(state.name);

  const levelInfo = getLevelInfo(state.exp);
  const from = levelInfo.cur.need;
  const to = levelInfo.next ? levelInfo.next.need : levelInfo.cur.need + 1;
  const now = Math.max(0, state.exp - from);
  const span = Math.max(1, to - from);
  const expPct = Math.min(100, Math.round((now / span) * 100));

  const g = state.goal;
  const goalSet = Boolean(g.title);
  const goalPct = g.target > 0 ? Math.min(100, Math.round((g.value / g.target) * 100)) : 0;

  const handleSaveName = () => {
    onSaveName(draftName.trim() || '宿主');
    setEditingName(false);
  };

  return (
    <section className="space-y-3">
      {/* 1.1 宿主身份与现实逆袭等级卡 */}
      <div className="hud-frame-wrap">
        <div className="hud-frame-body p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onOpenLevels}
                className="shrink-0 min-w-[52px] min-h-[52px] px-2.5 py-1.5 rounded-xl bg-gradient-to-br from-primary/25 to-black/60 border border-primary/55 flex flex-col items-center justify-center shadow-[0_0_14px_rgba(var(--primary-rgb),0.22)] hover:scale-105 transition-transform"
                title="点击查看10级逆袭阶梯"
              >
                <span className="font-hud text-[11px] tracking-widest text-text-sub leading-none">LV</span>
                <span className="font-hud tabular-hud text-xl font-black text-glow leading-tight">
                  {state.level}
                </span>
              </button>

              <div className="min-w-0">
                {!editingName ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(state.name);
                      setEditingName(true);
                    }}
                    className="flex items-center gap-1.5 cursor-pointer group text-left"
                    title="点击修改宿主称谓"
                  >
                    <h1 className="text-base font-black tracking-wide truncate text-text-main">
                      {state.name || '宿主'}
                    </h1>
                    <span className="text-xs text-text-muted group-hover:text-text-main">✎</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={10}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveName();
                      }}
                      autoFocus
                      className="w-28 bg-black/70 border border-primary rounded px-2 py-1 text-xs text-text-main focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      className="text-xs px-2.5 py-1 rounded bg-primary text-[#07090e] font-bold"
                    >
                      确认
                    </button>
                  </div>
                )}

                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={onOpenLevels}
                    className="text-[11px] font-bold px-2 py-0.5 rounded bg-primary/15 border border-primary/45 text-glow"
                  >
                    {levelInfo.cur.title}
                  </button>
                  <span className="text-[11px] text-text-muted">
                    已破局 <b className="font-hud tabular-hud text-text-main">{state.completed}</b> 次
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-text-muted">现实阶位经验</span>
              <span className="font-hud tabular-hud text-text-sub">
                {state.exp} / {levelInfo.next ? levelInfo.next.need : 'MAX'} EXP
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-black/65 border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-secondary via-primary to-primary-bright shadow-[0_0_8px_var(--primary)] transition-all duration-500"
                style={{ width: `${expPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 1.2 核心目标累积 + 生活秩序度 */}
      <div className="hud-frame-wrap">
        <div className="hud-frame-body p-3.5 space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs font-bold tracking-[0.14em] text-glow">目标累积推演</span>
            <span className="font-hud text-[11px] text-text-muted">GOAL TELEMETRY</span>
          </div>

          <div className="hud-subcard p-3.5 relative overflow-hidden">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="min-w-0">
                <div className="text-[11px] tracking-widest text-text-muted mb-0.5">主线目标</div>
                <div className="text-sm font-black text-glow truncate">
                  {goalSet ? g.title : '未设置主线目标'}
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onGoalAdd}
                  className="min-h-[32px] text-[11px] px-2.5 py-1 rounded-lg border border-primary/50 bg-primary/15 text-glow font-bold hover:bg-primary/25 transition-colors"
                >
                  +{g.step || 1}
                  {g.unit || ''}
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="btn-hud-ghost min-h-[32px] px-2.5 py-1 text-[11px]"
                >
                  编辑
                </button>
              </div>
            </div>

            <div
              className="font-hud tabular-hud text-2xl font-black leading-tight"
              style={{ color: 'var(--accent-wealth)' }}
            >
              {goalSet ? `${(g.value || 0).toLocaleString()}${g.unit || ''}` : '—'}
            </div>
            <div className="text-xs text-text-sub mt-1">
              {goalSet && g.target > 0
                ? `/ 目标 ${g.target.toLocaleString()}${g.unit || ''} · 已完成 ${goalPct}%`
                : '尚未设定目标值，点“编辑”填写'}
            </div>
            <div className="mt-2.5 w-full h-1.5 rounded-full bg-black/60 border border-white/10 overflow-hidden">
              <div
                className="h-full transition-all duration-700 rounded-full"
                style={{
                  width: `${goalPct}%`,
                  background: 'linear-gradient(90deg, var(--secondary), var(--accent-wealth))'
                }}
              />
            </div>
          </div>

          <div className="hud-subcard px-3.5 py-3 relative overflow-hidden">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-bold text-text-sub flex items-center gap-1.5">
                <span style={{ color: 'var(--accent-life)' }}>❖</span> 生活秩序度
              </span>
              <span className="font-hud tabular-hud font-bold" style={{ color: 'var(--accent-life)' }}>
                {state.lifeScore}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-black/65 border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, state.lifeScore)}%`,
                  background: 'linear-gradient(90deg, #6366f1, #a78bfa, #e879f9)'
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 1.3 五维现实能力属性面板 */}
      <div className="hud-frame-wrap">
        <div className="hud-frame-body p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-3.5 rounded-full bg-primary-bright" />
              <span className="text-xs font-bold tracking-[0.14em] text-glow">宿主五项属性</span>
            </div>
            <div className="text-[11px] px-2.5 py-0.5 rounded-full bg-primary/15 border border-primary/45">
              可用属性点：<b className="font-hud tabular-hud text-glow">{state.statPoints}</b>
            </div>
          </div>

          <div className="space-y-3">
            {STAT_META.map((meta) => {
              const val = state.stats[meta.key] || 0;
              const pct = Math.round((val / CONFIG.maxStatPerDim) * 100);
              const canAllocate = state.statPoints > 0 && val < CONFIG.maxStatPerDim;
              return (
                <div key={meta.key} className="flex items-center gap-3">
                  <div className="w-[76px] shrink-0">
                    <div className="flex items-center gap-1">
                      <span style={{ color: meta.color }} className="text-xs">
                        {meta.icon}
                      </span>
                      <span className="text-xs font-bold" style={{ color: meta.color }}>
                        {meta.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-text-muted leading-tight truncate">{meta.desc}</div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-text-muted font-hud">STAT</span>
                      <span className="font-hud tabular-hud font-bold" style={{ color: meta.color }}>
                        {val} / {CONFIG.maxStatPerDim}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-black/65 border border-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: `linear-gradient(90deg, ${meta.color}88, ${meta.color})`
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAllocatePoint(meta.key)}
                    aria-label={`为${meta.name}加一点`}
                    className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-sm font-black border transition-all ${
                      canAllocate
                        ? 'bg-primary/20 border-primary/60 text-primary-bright hover:bg-primary/30 active:scale-95'
                        : 'bg-white/5 border-white/10 text-white/30 cursor-not-allowed'
                    }`}
                  >
                    ＋
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
