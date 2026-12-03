'use client';

import { CATEGORY_META, type TaskItem } from '@/lib/host-data';

interface DirectiveViewProps {
  task: TaskItem;
  directiveSeq: number;
  onComplete: () => void;
  onRefresh: () => void;
}

export function DirectiveView({
  task,
  directiveSeq,
  onComplete,
  onRefresh
}: DirectiveViewProps) {
  const meta = CATEGORY_META[task.cat];
  const mainReward = task.cat === 'life' ? `生活秩序 +${task.days}%` : '破局 +1 次';

  return (
    <section className="flex-1 flex flex-col">
      <div className="hud-frame-wrap hud-frame-strong flex-1 flex flex-col">
        <div className="hud-frame-body flex-1 p-5 flex flex-col justify-between relative overflow-hidden">
          <div className="holo-scanner" aria-hidden="true" />

          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary-bright animate-ping" />
                <span className="text-xs font-black tracking-[0.18em] text-glow">系统唯一指令</span>
              </div>
              <span className="font-hud tabular-hud text-[11px] tracking-widest text-text-muted">
                DIRECTIVE #{String(directiveSeq).padStart(3, '0')}
              </span>
            </div>

            <div key={`${task.id}-${directiveSeq}`} className="animate-directive-in">
              <div className="flex items-center justify-between mb-3">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border"
                  style={{
                    color: meta.colorVar,
                    borderColor: `color-mix(in srgb, ${meta.fallbackHex} 50%, transparent)`,
                    backgroundColor: `color-mix(in srgb, ${meta.fallbackHex} 14%, transparent)`
                  }}
                >
                  {meta.label}
                </span>
                <span className="font-hud text-[11px] tracking-widest text-emerald-400">
                  ● SINGLE LOCKED
                </span>
              </div>

              <h2 className="text-xl font-black leading-snug tracking-wide text-text-main mb-3">
                {task.title}
              </h2>

              <p className="text-[13px] text-text-sub leading-relaxed mb-4">{task.desc}</p>

              <div className="rounded-xl bg-black/45 border-l-2 border-primary px-3.5 py-3 mb-4">
                <div className="font-hud text-[11px] tracking-widest text-glow mb-1">
                  SYSTEM ANALYSIS // 宿主态势研判
                </div>
                <p className="text-xs text-text-muted leading-relaxed">{task.prompt}</p>
              </div>

              <div className="rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-3 mb-5">
                <div className="text-[11px] tracking-widest text-text-muted mb-2">完成指令即刻兑现</div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span
                    className="px-2.5 py-1 rounded-md border"
                    style={{
                      color: meta.colorVar,
                      borderColor: `color-mix(in srgb, ${meta.fallbackHex} 45%, transparent)`,
                      backgroundColor: `color-mix(in srgb, ${meta.fallbackHex} 12%, transparent)`
                    }}
                  >
                    {mainReward}
                  </span>
                  <span className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 text-text-sub font-hud tabular-hud">
                    +{task.exp} EXP
                  </span>
                  <span className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 text-text-sub">
                    现实阶位提升
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={onComplete}
              className="btn-hud-primary w-full py-3.5 px-4 text-sm sm:text-[15px] tracking-wider flex items-center justify-center gap-2"
            >
              <span>⚡</span>
              <span>确认完成 · 领取奖励</span>
            </button>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-text-muted">每次仅锁定1条指令，杜绝选择内耗</span>
              <button
                type="button"
                onClick={onRefresh}
                className="btn-hud-ghost px-3 py-1.5 text-xs font-medium flex items-center gap-1 shrink-0"
              >
                <span>↻</span>
                <span>请求系统刷新指令</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
