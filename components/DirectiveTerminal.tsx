'use client';

import { useEffect, useRef, useState } from 'react';
import {
  calcStreakMultiplier,
  calcTaskRewardWithStreak,
  getThemeOption,
  rerollCost,
  type HostState,
  type SpiritKey,
  type StyleTheme,
  type TaskItem,
  type TimerState
} from '@/lib/host-data';
import { IconBolt, IconClock, IconRefresh } from '@/components/Icons';
import { TaskCardSpirit, type CompanionMood } from '@/components/SpiritCompanion';
import { ConceptCard, isConceptTheme } from '@/components/ConceptCards';
import { isLuxuryArtSkin } from '@/components/BackgroundLayers';

interface DirectiveTerminalProps {
  state: HostState;
  activeStyle: StyleTheme;
  task: TaskItem | null;
  spirit: SpiritKey | null;
  spiritMood: CompanionMood;
  isSpiritPreview?: boolean;
  onSpiritTap?: (msg: string) => void;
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
  activeStyle,
  task,
  spirit,
  spiritMood,
  isSpiritPreview = false,
  onSpiritTap,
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
  const streakMult = calcStreakMultiplier(state.streak);
  const reward = task ? calcTaskRewardWithStreak(task.ratePerMin, task.minutes, state.streak) : 0;
  const streakTag = streakMult > 1 ? `${state.streak} (×${streakMult})` : `${state.streak}`;
  const isLuxury = isLuxuryArtSkin(activeStyle);
  const skinMeta = getThemeOption(activeStyle);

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

  const progressRatio = totalSec > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSec)) : 1;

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

  const timerBtnLabel = running
    ? '暂停'
    : secondsLeft === 0
      ? '重来'
      : secondsLeft < totalSec
        ? '继续'
        : '开始计时';

  const handleTimerToggle = () => {
    if (running) {
      pauseTimer();
    } else {
      startTimer(secondsLeft === 0 ? totalSec : secondsLeft);
    }
  };

  const seqPadded = String(state.directiveSeq).padStart(3, '0');

  const renderActions = (ctaText: string) => (
    <div className="pt-0.5 space-y-1.5">
      <button
        type="button"
        onClick={onComplete}
        className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-wide flex items-center justify-center gap-2"
      >
        <IconBolt className="w-4 h-4" />
        <span>{ctaText}</span>
      </button>

      <button
        type="button"
        onClick={onReroll}
        disabled={rerollExhausted}
        className={`w-full min-h-[32px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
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
  );

  // =========================================================================
  // 5 套博物馆级原画专属皮肤：上方留白展示器物原画，下方轻盈磨砂控制台（严格一屏）
  // =========================================================================
  if (isLuxury) {
    return (
      <section className="flex-1 flex flex-col justify-between min-h-0 py-1">
        {/* 上方器物留白展示区：仅左上角一枚极简品质徽章，完整露出主原画 */}
        <div className="flex items-start justify-between pt-0.5 px-0.5">
          <div className="luxury-rarity-pill">
            {skinMeta.rarity && <span className="luxury-rarity-tag">{skinMeta.rarity}</span>}
            <span className="luxury-rarity-name">{skinMeta.label}</span>
          </div>
          <div className="luxury-stat-pill font-hud tabular-hud">
            完成 <b>{state.completed}</b> · 连胜 <b className="text-positive">{streakTag}</b>
          </div>
        </div>

        {/* 下方轻盈磨砂控制台：不遮挡器物本体，一屏容纳全部操作 */}
        <div className="w-full mt-auto">
          <div className="relative">
            <TaskCardSpirit
              spirit={spirit}
              mood={spiritMood}
              dispatchKey={task ? `${task.id}-${state.directiveSeq}` : 'standby'}
              isPreview={isSpiritPreview}
              onTap={onSpiritTap}
            />

            {!task ? (
              <div className="luxury-console px-5 py-5 text-center space-y-1.5 animate-dispatch-pop">
                <h2 className="text-lg font-bold text-text-main">系统待机</h2>
                <p className="text-xs text-text-muted leading-relaxed">
                  当前时间暂无可派发指令，到点进入自动派发
                </p>
              </div>
            ) : (
              <div
                key={`${task.id}-${state.directiveSeq}-${activeStyle}`}
                className="luxury-console px-4 py-3.5 space-y-2.5 animate-dispatch-pop"
              >
                {/* 第一行：任务标题 + 赏金回报 */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <h2 className="text-[19px] font-bold leading-snug tracking-tight text-text-main line-clamp-2">
                      {task.title}
                    </h2>
                    {task.desc && (
                      <p className="text-xs text-text-sub leading-snug line-clamp-1">
                        {task.desc}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right font-hud tabular-hud pt-0.5">
                    <div className="text-[19px] font-bold text-positive leading-none">
                      +¥{reward}
                    </div>
                    <div className="text-[10px] text-text-muted mt-1">
                      {task.minutes > 0 ? `${task.minutes} 分钟` : '即时确认'}
                      {streakMult > 1 ? ` · ×${streakMult}` : ''}
                    </div>
                  </div>
                </div>

                {/* 第二行：单行紧凑计时条（仅计时任务显示） */}
                {task.minutes > 0 && (
                  <div className="luxury-timer-row">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`font-hud tabular-hud text-xl font-bold leading-none shrink-0 ${
                          secondsLeft === 0 ? 'text-positive' : 'text-glow'
                        }`}
                      >
                        {formatSeconds(secondsLeft)}
                      </span>
                      <div className="h-1.5 flex-1 rounded-full bg-border-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.round(progressRatio * 100)}%`,
                            background: 'linear-gradient(90deg, var(--primary), var(--primary-bright))'
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleTimerToggle}
                        className="btn-hud-ghost min-h-[32px] px-2.5 py-1 text-xs font-semibold"
                      >
                        {timerBtnLabel}
                      </button>
                      {(secondsLeft < totalSec || running) && (
                        <button
                          type="button"
                          onClick={() => onTimerChange(null)}
                          className="btn-hud-ghost min-h-[32px] px-2 py-1 text-xs"
                        >
                          重置
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 第三行：主行动按钮 + 换一条 */}
                <div className="pt-0.5 space-y-1">
                  <button
                    type="button"
                    onClick={onComplete}
                    className="btn-hud-primary w-full py-2.5 px-4 text-sm font-semibold tracking-wide flex items-center justify-center gap-2"
                  >
                    <IconBolt className="w-4 h-4" />
                    <span>确认完成 · 入账 ¥{reward}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onReroll}
                    disabled={rerollExhausted}
                    className={`w-full min-h-[28px] px-3 py-0.5 rounded-xl text-[11px] font-medium transition-colors flex items-center justify-center gap-1.5 ${
                      rerollExhausted
                        ? 'text-text-muted/60 cursor-not-allowed'
                        : 'text-text-muted hover:text-text-main'
                    }`}
                  >
                    <IconRefresh className="w-3 h-3" />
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
            )}
          </div>
        </div>
      </section>
    );
  }

  if (!task) {
    return (
      <section className={`flex-1 flex flex-col justify-center py-1.5 ${spirit ? 'pt-1' : ''}`}>
        <div className="hud-float-stage relative">
          <TaskCardSpirit
            spirit={spirit}
            mood={spiritMood}
            dispatchKey="standby"
            isPreview={isSpiritPreview}
            onTap={onSpiritTap}
          />
          <div className="hud-frame-wrap hud-frame-strong hud-floating-panel animate-dispatch-pop">
            <div className="hud-frame-body px-6 py-10 flex flex-col items-center justify-center text-center gap-3 relative">
              <div className="holo-scanner" aria-hidden="true" />
              <span className="hud-corner hud-corner-tl" aria-hidden="true" />
              <span className="hud-corner hud-corner-tr" aria-hidden="true" />
              <span className="hud-corner hud-corner-bl" aria-hidden="true" />
              <span className="hud-corner hud-corner-br" aria-hidden="true" />
              <div className="font-hud text-[11px] tracking-[0.18em] px-3 py-1 rounded-full bg-primary/12 border border-primary/35 text-glow">
                SYSTEM STANDBY
              </div>
              <h2 className="text-xl font-bold text-glow">系统待机</h2>
              <p className="text-sm text-text-muted leading-relaxed">
                当前时间暂无可派发指令，到点进入自动派发
              </p>
            </div>
          </div>
        </div>
        <div className="hud-float-shadow" aria-hidden="true" />
      </section>
    );
  }

  const renderClassicLayout = () => (
    <div className="hud-frame-body p-4 space-y-3 relative">
      <div className="holo-scanner" aria-hidden="true" />
      <span className="hud-corner hud-corner-tl" aria-hidden="true" />
      <span className="hud-corner hud-corner-tr" aria-hidden="true" />
      <span className="hud-corner hud-corner-bl" aria-hidden="true" />
      <span className="hud-corner hud-corner-br" aria-hidden="true" />

      <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
          <span className="font-hud text-[11px] font-semibold tracking-[0.16em] text-glow">
            SYSTEM DISPATCH
          </span>
          <span className="font-hud tabular-hud text-[11px] text-text-muted">#{seqPadded}</span>
        </div>
        <span className="text-[11px] text-text-muted font-hud tabular-hud shrink-0">
          已执行 <b className="text-text-main">{state.completed}</b> · 连胜{' '}
          <b className="text-positive">{streakTag}</b>
        </span>
      </div>

      <div className="space-y-2.5">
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
          <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
            {task.title}
          </h2>
          <p className="text-sm text-text-sub leading-snug line-clamp-2">{task.desc}</p>
        </div>

        {task.minutes > 0 && (
          <div className="rounded-xl bg-panel-sub border border-line px-3.5 py-2.5 flex items-center justify-between gap-2.5">
            <div>
              <div className="text-xs text-text-muted mb-0.5">
                计时{running ? ' · 进行中' : secondsLeft > 0 && secondsLeft < totalSec ? ' · 已暂停' : ''}
              </div>
              <div
                className={`font-hud tabular-hud text-2xl font-bold leading-none ${
                  secondsLeft === 0 ? 'text-positive' : 'text-glow'
                }`}
              >
                {formatSeconds(secondsLeft)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTimerToggle}
                className="btn-hud-ghost min-h-[40px] px-3.5 py-1.5 text-xs font-semibold"
              >
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button
                  type="button"
                  onClick={() => onTimerChange(null)}
                  className="btn-hud-ghost min-h-[40px] px-3 py-1.5 text-xs"
                >
                  重置
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {renderActions(`确认完成 · 入账 ¥${reward}`)}
    </div>
  );

  return (
    <section className={`flex-1 flex flex-col justify-center py-1.5 ${spirit ? 'pt-1' : ''}`}>
      <div className="hud-float-stage relative">
        <TaskCardSpirit
          spirit={spirit}
          mood={spiritMood}
          dispatchKey={`${task.id}-${state.directiveSeq}`}
          isPreview={isSpiritPreview}
          onTap={onSpiritTap}
        />
        {isConceptTheme(activeStyle) ? (
          <div key={`${task.id}-${state.directiveSeq}-${activeStyle}`} className="animate-dispatch-pop">
            <ConceptCard
              style={activeStyle}
              state={state}
              task={task}
              reward={reward}
              streakMult={streakMult}
              totalSec={totalSec}
              secondsLeft={secondsLeft}
              running={running}
              progressRatio={progressRatio}
              timerBtnLabel={timerBtnLabel}
              rerollCount={rerollCount}
              rerollMax={rerollMax}
              rerollExhausted={rerollExhausted}
              nextRerollCost={nextRerollCost}
              onTimerToggle={handleTimerToggle}
              onTimerReset={() => onTimerChange(null)}
              onComplete={onComplete}
              onReroll={onReroll}
            />
          </div>
        ) : (
          <div
            key={`${task.id}-${state.directiveSeq}-${activeStyle}`}
            className="hud-frame-wrap hud-frame-strong hud-floating-panel animate-dispatch-pop"
          >
            {renderClassicLayout()}
          </div>
        )}
      </div>
      <div className="hud-float-shadow" aria-hidden="true" />
    </section>
  );
}
