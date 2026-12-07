'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ALL_SLOTS,
  CONFIG,
  slotsLabel,
  type HostState,
  type TaskItem,
  type TimerState
} from '@/lib/host-data';

interface DirectiveTerminalProps {
  state: HostState;
  task: TaskItem | null;
  onComplete: () => void;
  onReroll: () => void;
  onTimerDone: () => void;
  onTimerChange: (timer: TimerState | null) => void;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DirectiveTerminal({
  state,
  task,
  onComplete,
  onReroll,
  onTimerDone,
  onTimerChange
}: DirectiveTerminalProps) {
  const totalSec = Math.max(0, (task?.minutes ?? 0) * 60);
  const timer =
    task && state.timer && state.timer.taskId === task.id && state.timer.totalSec === totalSec
      ? state.timer
      : null;
  const running = !!(timer && timer.endsAt);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [running]);

  const secondsLeft = timer
    ? timer.endsAt
      ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
      : timer.remaining
    : totalSec;

  const doneRef = useRef(false);
  useEffect(() => {
    if (!running || secondsLeft > 0) {
      if (!running) doneRef.current = false;
      return;
    }
    if (doneRef.current) return;
    doneRef.current = true;
    onTimerChange({ ...(timer as TimerState), endsAt: null, remaining: 0 });
    onTimerDone();
  }, [running, secondsLeft, timer, onTimerChange, onTimerDone]);

  const startTimer = (from: number) => {
    if (!task || from <= 0) return;
    onTimerChange({
      taskId: task.id,
      totalSec,
      remaining: from,
      endsAt: Date.now() + from * 1000
    });
  };
  const pauseTimer = () => {
    if (!timer) return;
    onTimerChange({ ...timer, remaining: secondsLeft, endsAt: null });
  };

  const rerollCost =
    CONFIG.rerollCosts[Math.min(state.rerollCount, CONFIG.rerollCosts.length - 1)];
  const rerollLeft = Math.max(0, CONFIG.rerollMax - state.rerollCount);

  return (
    <section className="flex-1 flex flex-col gap-3">
      {/* 顶部核心指标：宿主执行统计 + 总赏金 */}
      <div className="hud-frame-wrap">
        <div className="hud-frame-body px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-text-muted font-bold tracking-wider mb-1">
                {state.name || '宿主'}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-text-muted">
                <span>
                  已执行 <b className="font-hud tabular-hud text-text-main">{state.completed}</b> 次
                </span>
                <span>
                  连胜 <b className="font-hud tabular-hud text-emerald-400">{state.streak}</b> 次
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-text-muted">总赏金</div>
              <div className="font-hud tabular-hud text-lg font-black text-glow leading-tight">
                ¥{state.coins}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 中央指令台 */}
      {task ? (
        <div className="hud-frame-wrap hud-frame-strong flex-1 flex flex-col">
          <div className="hud-frame-body flex-1 p-5 flex flex-col justify-between relative overflow-hidden">
            <div className="holo-scanner" aria-hidden="true" />

            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary-bright animate-ping" />
                  <span className="text-xs font-black tracking-[0.18em] text-glow">系统指令</span>
                </div>
                <span className="font-hud tabular-hud text-[11px] tracking-widest text-text-muted">
                  DIRECTIVE #{String(state.directiveSeq).padStart(3, '0')}
                </span>
              </div>

              <div key={`${task.id}-${state.directiveSeq}`} className="animate-directive-in">
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border border-primary/45 bg-primary/15 text-glow font-hud tabular-hud">
                      {task.minutes > 0 ? `⏱ ${task.minutes} 分钟` : '⚡ 即时确认'}
                    </span>
                    <span className="px-2 py-1 rounded-md text-[11px] font-bold border border-white/15 bg-white/5 text-text-sub">
                      {slotsLabel(task.slots && task.slots.length ? task.slots : ALL_SLOTS)}
                    </span>
                  </span>
                  <span className="font-hud tabular-hud text-[11px] font-bold text-emerald-400">
                    赏金 ¥{task.coins}
                  </span>
                </div>

                <h2 className="text-xl font-black leading-snug tracking-wide text-text-main mb-2.5">
                  {task.title}
                </h2>

                <p className="text-[13px] text-text-sub leading-relaxed mb-4">{task.desc}</p>

                {/* 内置执行计时器 */}
                {task.minutes > 0 && (
                  <div className="rounded-xl bg-black/50 border border-white/10 px-4 py-3 mb-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-text-muted mb-0.5">
                        执行倒计时{running ? ' · 进行中' : secondsLeft > 0 && secondsLeft < totalSec ? ' · 已暂停' : ''}
                      </div>
                      <div
                        className={`font-hud tabular-hud text-2xl font-black ${
                          secondsLeft === 0 ? 'text-emerald-400' : 'text-glow'
                        }`}
                      >
                        {formatSeconds(secondsLeft)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (running) {
                            pauseTimer();
                          } else {
                            startTimer(secondsLeft);
                          }
                        }}
                        className="btn-hud-ghost px-3.5 py-1.5 text-xs font-bold"
                      >
                        {running
                          ? '暂停'
                          : secondsLeft === 0
                            ? '重来'
                            : secondsLeft < totalSec
                              ? '继续'
                              : '开始计时'}
                      </button>
                      {(secondsLeft < totalSec || running) && (
                        <button
                          type="button"
                          onClick={() => {
                            onTimerChange(null);
                          }}
                          className="btn-hud-ghost px-2.5 py-1.5 text-xs"
                        >
                          重置
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={onComplete}
                className="btn-hud-primary w-full py-3.5 px-4 text-sm sm:text-[15px] tracking-wider flex items-center justify-center gap-2"
              >
                <span>⚡</span>
                <span>确认完成 · 入账 ¥{task.coins}</span>
              </button>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onReroll}
                  disabled={rerollLeft <= 0 || state.coins < rerollCost}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    rerollLeft <= 0 || state.coins < rerollCost
                      ? 'border-white/10 text-text-muted cursor-not-allowed'
                      : 'border-amber-400/40 text-amber-300 hover:bg-amber-500/10'
                  }`}
                >
                  {rerollLeft <= 0
                    ? '重抽 · 今日已用尽'
                    : state.coins < rerollCost
                      ? `重抽 · 赏金不足`
                      : `重抽 (剩${rerollLeft}次 ¥${rerollCost})`}
                </button>
              </div>
              <div className="text-[10px] text-text-muted text-center pt-0.5">
                完成自动下发下一条 · 重抽每日 {CONFIG.rerollMax} 次，费用翻倍
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
