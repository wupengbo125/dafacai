'use client';

import { useEffect, useState } from 'react';
import { CONFIG, type HostState, type TaskItem } from '@/lib/host-data';

interface DirectiveTerminalProps {
  state: HostState;
  task: TaskItem;
  onComplete: () => void;
  onSkip: () => void;
  onReroll: () => void;
  onClearPenalty: () => void;
  onTimerDone: () => void;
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
  onSkip,
  onReroll,
  onClearPenalty,
  onTimerDone
}: DirectiveTerminalProps) {
  const totalSec = Math.max(0, task.minutes * 60);
  const [secondsLeft, setSecondsLeft] = useState(totalSec);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    setSecondsLeft(Math.max(0, task.minutes * 60));
    setRunning(false);
  }, [task.id, task.minutes, state.directiveSeq]);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          onTimerDone();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, secondsLeft, onTimerDone]);

  const syncColor =
    state.syncRate >= 70 ? '#34d399' : state.syncRate >= 35 ? 'var(--primary-bright)' : '#fb7185';

  const rerollCost =
    CONFIG.rerollCosts[Math.min(state.rerollCount, CONFIG.rerollCosts.length - 1)];
  const rerollLeft = Math.max(0, CONFIG.rerollMax - state.rerollCount);

  return (
    <section className="flex-1 flex flex-col gap-3">
      {/* 顶部双核心指标：同步率 + 总赏金 + 连胜 */}
      <div className="hud-frame-wrap">
        <div className="hud-frame-body px-4 py-3">
          <div className="grid grid-cols-3 gap-2 items-center">
            <div className="col-span-2 pr-2">
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="text-text-muted font-bold tracking-wider">
                  {state.name || '宿主'} · 系统同步率
                </span>
                <span className="font-hud tabular-hud font-black" style={{ color: syncColor }}>
                  {state.syncRate}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-black/65 border border-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${state.syncRate}%`,
                    background: syncColor
                  }}
                />
              </div>
            </div>

            <div className="border-l border-white/10 pl-3 text-right">
              <div className="text-[11px] text-text-muted">总赏金</div>
              <div className="font-hud tabular-hud text-lg font-black text-glow leading-tight">
                ¥{state.coins}
              </div>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-text-muted">
            <span>
              已执行 <b className="font-hud tabular-hud text-text-main">{state.completed}</b> 次
            </span>
            <span>
              当前连胜 <b className="font-hud tabular-hud text-emerald-400">{state.streak}</b> 次
            </span>
          </div>
        </div>
      </div>

      {/* 中央指令台 */}
      {state.pendingPenalty ? (
        <div className="hud-frame-wrap flex-1 flex flex-col" style={{ background: 'linear-gradient(135deg, #fb7185, rgba(251,113,133,0.35))' }}>
          <div className="hud-frame-body flex-1 p-5 flex flex-col justify-between relative overflow-hidden">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-rose-500/25">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span className="text-xs font-black tracking-[0.18em] text-rose-400">
                    惩罚指令
                  </span>
                </div>
                <span className="font-hud text-[11px] tracking-widest text-rose-300">
                  PENALTY LOCKED
                </span>
              </div>

              <div className="inline-block px-2.5 py-1 rounded-md text-xs font-bold border border-rose-400/50 bg-rose-500/15 text-rose-300 mb-3">
                同步率已扣除 {CONFIG.skipPenaltySync}%
              </div>

              <h2 className="text-xl font-black leading-snug text-text-main mb-3">
                {state.pendingPenalty}
              </h2>

              <p className="text-[13px] text-text-sub leading-relaxed">
                【警告】检测到宿主跳过常规指令，系统已锁定主线抽签权限。请立即执行上述补救动作，完成后方可解锁下一条指令。
              </p>
            </div>

            <button
              type="button"
              onClick={onClearPenalty}
              className="w-full min-h-[46px] py-3.5 px-4 rounded-xl font-black text-sm tracking-wider bg-rose-500 text-white hover:bg-rose-400 active:scale-[0.98] transition-all shadow-[0_4px_18px_rgba(244,63,94,0.35)]"
            >
              已完成惩罚 · 解除系统锁定
            </button>
          </div>
        </div>
      ) : (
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
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border border-primary/45 bg-primary/15 text-glow font-hud tabular-hud">
                    {task.minutes > 0 ? `⏱ ${task.minutes} 分钟` : '⚡ 即时确认'}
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
                      <div className="text-[11px] text-text-muted mb-0.5">执行倒计时</div>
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
                          if (secondsLeft === 0) {
                            setSecondsLeft(totalSec);
                            setRunning(true);
                          } else {
                            setRunning((r) => !r);
                          }
                        }}
                        className="btn-hud-ghost px-3.5 py-1.5 text-xs font-bold"
                      >
                        {secondsLeft === 0 ? '重来' : running ? '暂停' : '开始计时'}
                      </button>
                      {secondsLeft < totalSec && (
                        <button
                          type="button"
                          onClick={() => {
                            setRunning(false);
                            setSecondsLeft(totalSec);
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
                  onClick={onSkip}
                  className="flex-1 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-300/85 hover:text-rose-300 hover:bg-rose-500/10 border border-rose-400/25 transition-colors"
                >
                  跳过 (-{CONFIG.skipPenaltySync}% 同步率)
                </button>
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
      )}
    </section>
  );
}
