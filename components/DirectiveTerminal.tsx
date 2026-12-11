'use client';

import { useEffect, useRef, useState } from 'react';
import {
  calcTaskReward,
  rerollCost,
  timeRangeLabel,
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
  rerollCount: number;
  rerollMax: number;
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
  rerollCount,
  rerollMax,
  onTimerDone,
  onTimerChange
}: DirectiveTerminalProps) {
  const rerollExhausted = rerollCount >= rerollMax;
  const nextRerollCost = rerollExhausted ? 0 : rerollCost(rerollCount);
  const totalSec = Math.max(0, (task?.minutes ?? 0) * 60);
  const reward = task ? calcTaskReward(task.ratePerMin, task.minutes) : 0;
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
    <section className="flex-1 flex flex-col justify-center py-4 pb-6">
      {/* 单卡聚合悬浮指令视窗 */}
      {task ? (
        <>
          <div className="hud-float-stage">
            <div
              key={`${task.id}-${state.directiveSeq}`}
              className="hud-frame-wrap hud-frame-strong hud-floating-panel animate-dispatch-pop"
            >
              <div className="hud-frame-body p-6 space-y-5 relative">
                <div className="holo-scanner" aria-hidden="true" />
                <span className="hud-corner hud-corner-tl" aria-hidden="true" />
                <span className="hud-corner hud-corner-tr" aria-hidden="true" />
                <span className="hud-corner hud-corner-bl" aria-hidden="true" />
                <span className="hud-corner hud-corner-br" aria-hidden="true" />

                <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                    <span className="font-hud text-[11px] font-semibold tracking-[0.16em] text-glow">
                      SYSTEM DISPATCH
                    </span>
                    <span className="font-hud tabular-hud text-[11px] text-text-muted">
                      #{String(state.directiveSeq).padStart(3, '0')}
                    </span>
                  </div>
                  <span className="text-[11px] text-text-muted font-hud tabular-hud shrink-0">
                    已执行 <b className="text-text-main">{state.completed}</b> · 连胜{' '}
                    <b className="text-positive">{state.streak}</b>
                  </span>
                </div>

                <div className="space-y-3.5">
                  <div className="text-xs font-semibold tracking-wide text-glow">
                    【叮！{state.name || '宿主'}，新任务已派发】
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 flex-wrap min-w-0">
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
                      <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-panel-sub text-text-sub font-hud tabular-hud">
                        {timeRangeLabel(task.startTime, task.endTime)}
                      </span>
                      {task.repeatMode === 'multi' && (
                        <span className="px-2 py-1 rounded-lg text-xs font-medium bg-primary/12 text-glow">
                          一日多次
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-baseline gap-1.5 shrink-0 font-hud tabular-hud">
                      {task.minutes > 0 && (
                        <span className="text-[11px] text-text-muted">¥{task.ratePerMin}/分</span>
                      )}
                      <span className="text-sm font-bold text-positive">+¥{reward}</span>
                    </span>
                  </div>

                  <div className="space-y-2 pt-0.5">
                    <h2 className="text-2xl font-bold leading-snug tracking-tight text-text-main">
                      {task.title}
                    </h2>
                    <p className="text-sm text-text-sub leading-relaxed">{task.desc}</p>
                  </div>

                  {/* 内置执行计时器 */}
                  {task.minutes > 0 && (
                    <div className="rounded-xl bg-panel-sub border border-line px-4 py-3.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-text-muted mb-0.5">
                          计时{running ? ' · 进行中' : secondsLeft > 0 && secondsLeft < totalSec ? ' · 已暂停' : ''}
                        </div>
                        <div
                          className={`font-hud tabular-hud text-3xl font-bold leading-none ${
                            secondsLeft === 0 ? 'text-positive' : 'text-glow'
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

                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    onClick={onComplete}
                    className="btn-hud-primary w-full py-3.5 px-4 text-sm tracking-wide flex items-center justify-center gap-2"
                  >
                    <IconBolt className="w-4 h-4" />
                    <span>确认完成 · 入账 ¥{reward}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onReroll}
                    disabled={rerollExhausted}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
                      rerollExhausted
                        ? 'text-text-muted/60 cursor-not-allowed'
                        : 'text-text-muted hover:text-text-main hover:bg-panel-sub/70'
                    }`}
                  >
                    <IconRefresh className="w-3.5 h-3.5" />
                    <span>
                      {rerollExhausted
                        ? `今日换签已用完（${rerollMax}/${rerollMax}）`
                        : nextRerollCost === 0
                          ? `换一条 · 免费（${rerollCount}/${rerollMax}）`
                          : `换一条 · ¥${nextRerollCost}（${rerollCount}/${rerollMax}）`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="hud-float-shadow" aria-hidden="true" />
        </>
      ) : null}
    </section>
  );
}
