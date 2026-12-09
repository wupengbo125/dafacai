'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ALL_SLOTS,
  slotsLabel,
  type HostState,
  type TaskItem,
  type TimerState
} from '@/lib/host-data';
import { IconBolt, IconClock, IconRefresh } from '@/components/Icons';

interface DirectiveTerminalProps {
  state: HostState;
  task: TaskItem | null;
  onComplete: () => void;
  onReroll: () => void;
  rerollUsed: boolean;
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
  rerollUsed,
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

  return (
    <section className="flex-1 flex flex-col gap-3">
      {/* 顶部核心指标：宿主执行统计 */}
      <div className="hud-frame-wrap">
        <div className="hud-frame-body px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-text-sub font-semibold tracking-wider">
              {state.name || '宿主'}
            </span>
            <div className="flex items-center gap-4 text-xs text-text-muted">
              <span>
                已执行 <b className="font-hud tabular-hud text-text-main">{state.completed}</b> 次
              </span>
              <span>
                连胜 <b className="font-hud tabular-hud text-emerald-400">{state.streak}</b> 次
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 中央指令台 */}
      {task ? (
        <div className="hud-frame-wrap hud-frame-strong flex-1 flex flex-col">
          <div className="hud-frame-body flex-1 p-5 flex flex-col justify-between relative">
            <div className="holo-scanner" aria-hidden="true" />

            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <span className="text-xs font-bold tracking-[0.16em] text-glow">系统指令</span>
                </div>
                <span className="font-hud tabular-hud text-[11px] tracking-widest text-text-muted">
                  DIRECTIVE #{String(state.directiveSeq).padStart(3, '0')}
                </span>
              </div>

              <div key={`${task.id}-${state.directiveSeq}`} className="animate-directive-in">
                <div className="flex items-center justify-between mb-3.5 gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-primary/12 text-glow font-hud tabular-hud">
                      {task.minutes > 0 ? (
                        <>
                          <IconClock className="w-3.5 h-3.5" />
                          <span>{task.minutes} 分钟</span>
                        </>
                      ) : (
                        <>
                          <IconBolt className="w-3.5 h-3.5" />
                          <span>即时确认</span>
                        </>
                      )}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/[0.06] text-text-sub">
                      {slotsLabel(task.slots && task.slots.length ? task.slots : ALL_SLOTS)}
                    </span>
                  </span>
                  <span className="font-hud tabular-hud text-xs font-semibold text-emerald-400 shrink-0">
                    赏金 ¥{task.coins}
                  </span>
                </div>

                <h2 className="text-[22px] font-bold leading-snug tracking-tight text-text-main mb-2.5">
                  {task.title}
                </h2>

                <p className="text-sm text-text-sub leading-relaxed mb-5">{task.desc}</p>

                {/* 内置执行计时器 */}
                {task.minutes > 0 && (
                  <div className="rounded-xl bg-black/30 border border-white/[0.07] px-4 py-3.5 mb-5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-text-muted mb-0.5">
                        计时{running ? ' · 进行中' : secondsLeft > 0 && secondsLeft < totalSec ? ' · 已暂停' : ''}
                      </div>
                      <div
                        className={`font-hud tabular-hud text-3xl font-bold leading-none ${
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
                        className="btn-hud-ghost min-h-[40px] px-3.5 py-1.5 text-xs font-semibold"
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
                          className="btn-hud-ghost min-h-[40px] px-3 py-1.5 text-xs"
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
                className="btn-hud-primary w-full py-3 px-4 text-sm tracking-wide flex items-center justify-center gap-2"
              >
                <IconBolt className="w-4 h-4" />
                <span>确认完成 · 入账 ¥{task.coins}</span>
              </button>

              <button
                type="button"
                onClick={onReroll}
                disabled={rerollUsed}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 ${
                  rerollUsed
                    ? 'border-white/[0.07] text-text-muted cursor-not-allowed'
                    : 'border-white/15 text-text-sub hover:border-primary/45 hover:text-text-main'
                }`}
              >
                <IconRefresh className="w-3.5 h-3.5" />
                <span>{rerollUsed ? '本条已换过' : '换一条'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
