'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { useEffect, useRef, useState } from 'react';
import { SoundFX } from '@/lib/sound';
import {
  calcStreakMultiplier,
  calcTaskRewardWithStreak,
  formatIntervalLabel,
  getTaskMinIntervalMinutes,
  rerollCost,
  type SpiritKey,
  type TaskItem,
  type TimerState
} from '@/lib/host-data';
import {
  PREP_COUNTDOWN_SECONDS,
  clampDurationMinutes,
  completeDirectiveTimer,
  computeTimerView,
  didCrossMidpoint,
  formatCountdownSeconds,
  overrideDirectiveTimer,
  resolveTaskTimer,
  startDirectiveTimer,
  startDirectiveTimerWithPrep,
  toggleDirectiveTimer
} from '@/lib/directive-timer';
import { IconBolt, IconClock, IconRefresh } from '@/components/Icons';
import { StarlightBurstCanvas, TaskCardSpirit, type CompanionMood } from '@/components/SpiritCompanion';
import { InlineDurationRuler } from '@/components/InlineDurationRuler';
import { TaskMediaStage } from '@/components/TaskMediaStage';

const COIN_DROPS = [
  { left: 6, delay: 0.0, size: 17, drift: -10 },
  { left: 13, delay: 0.05, size: 14, drift: 8 },
  { left: 20, delay: 0.02, size: 19, drift: -6 },
  { left: 27, delay: 0.11, size: 15, drift: 12 },
  { left: 34, delay: 0.04, size: 18, drift: -8 },
  { left: 41, delay: 0.14, size: 16, drift: 6 },
  { left: 48, delay: 0.01, size: 20, drift: -4 },
  { left: 55, delay: 0.09, size: 15, drift: 10 },
  { left: 62, delay: 0.03, size: 18, drift: -11 },
  { left: 69, delay: 0.13, size: 16, drift: 7 },
  { left: 76, delay: 0.06, size: 19, drift: -7 },
  { left: 83, delay: 0.12, size: 15, drift: 9 },
  { left: 90, delay: 0.04, size: 17, drift: -9 },
  { left: 24, delay: 0.19, size: 16, drift: 5 },
  { left: 51, delay: 0.17, size: 18, drift: -5 },
  { left: 78, delay: 0.2, size: 15, drift: 6 }
] as const;

export interface DirectiveTerminalProps {
  hostName: string;
  completed: number;
  todayIncome?: number;
  streak: number;
  directiveSeq: number;
  timer: TimerState | null;
  task: TaskItem | null;
  spirit: SpiritKey | null;
  spiritMood: CompanionMood;
  isSpiritPreview?: boolean;
  previewBanner?: { label: string; onBack: () => void } | null;
  onSpiritTap?: (msg: string) => void;
  onComplete: (soundAlreadyPlayed?: boolean) => void;
  onReroll: () => void;
  rerollCount: number;
  rerollMax: number;
  isQueueJumped?: boolean;
  hasDeferredTask?: boolean;
  onCancelQueueJump?: () => void;
  onTimerDone: () => void;
  onTimerChange: (timer: TimerState | null) => void;
}

export function DirectiveTerminal({
  hostName,
  completed,
  todayIncome = 0,
  streak,
  directiveSeq,
  timer: rawTimer,
  task,
  spirit,
  spiritMood,
  isSpiritPreview = false,
  previewBanner = null,
  onSpiritTap,
  onComplete,
  onReroll,
  rerollCount,
  rerollMax,
  isQueueJumped = false,
  hasDeferredTask = false,
  onCancelQueueJump,
  onTimerDone,
  onTimerChange
}: DirectiveTerminalProps) {
  const rerollExhausted = rerollCount >= rerollMax;
  const nextRerollCost = rerollExhausted ? 0 : rerollCost(rerollCount);
  const defaultTotalSec = Math.max(0, (task?.minutes ?? 0) * 60);
  const streakMult = calcStreakMultiplier(streak);
  const reward = task ? calcTaskRewardWithStreak(task.ratePerMin, task.minutes, streak) : 0;
  const timer = resolveTaskTimer(rawTimer, task?.id ?? null, defaultTotalSec);
  const [customTotalOverride, setCustomTotalOverride] = useState<{ taskId: number; sec: number } | null>(null);
  const idleOverrideSec =
    !timer && task && customTotalOverride?.taskId === task.id ? customTotalOverride.sec : null;
  const totalSec = timer ? timer.totalSec : (idleOverrideSec ?? defaultTotalSec);
  const isCustomDuration = totalSec !== defaultTotalSec && defaultTotalSec > 0;

  const [now, setNow] = useState(() => Date.now());
  const [haloBurst, setHaloBurst] = useState(false);
  const [editingTime, setEditingTime] = useState(false);
  const lastTapRef = useRef<{ ts: number; x: number; y: number }>({ ts: 0, x: 0, y: 0 });
  const lastOpenTsRef = useRef(0);
  const timerView = computeTimerView(timer, totalSec, now);

  useEffect(() => {
    setEditingTime(false);
    setCustomTotalOverride(null);
  }, [task?.id, directiveSeq]);

  const isPrepping = timerView.isPrepping;
  const prepSecondsLeft = timerView.prepSecondsLeft;

  useEffect(() => {
    const syncNow = () => setNow(Date.now());
    syncNow();
    if (!timerView.running && !isPrepping) return;
    const id = window.setInterval(syncNow, isPrepping ? 250 : 500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncNow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncNow);
    };
  }, [timerView.running, isPrepping]);

  const doneRef = useRef(false);
  useEffect(() => {
    if (!timerView.isDone) {
      if (!timerView.running) doneRef.current = false;
      return;
    }
    if (doneRef.current || !timer) return;
    doneRef.current = true;
    onTimerChange(completeDirectiveTimer(timer));
    onTimerDone();
  }, [timerView.isDone, timerView.running, timer, onTimerChange, onTimerDone]);

  // 10秒准备倒计时读秒 + 准备结束自动进入正式计时提示音
  const prevPrepSecRef = useRef<number | null>(null);
  const wasPreppingRef = useRef(false);
  useEffect(() => {
    if (isPrepping) {
      if (
        prevPrepSecRef.current !== null &&
        prepSecondsLeft !== prevPrepSecRef.current &&
        prepSecondsLeft > 0
      ) {
        SoundFX.tick();
      }
      prevPrepSecRef.current = prepSecondsLeft;
      wasPreppingRef.current = true;
      return;
    }
    if (wasPreppingRef.current && timerView.running) {
      SoundFX.startTask();
    }
    wasPreppingRef.current = false;
    prevPrepSecRef.current = null;
  }, [isPrepping, prepSecondsLeft, timerView.running]);

  // 正式倒计时：过半提示音（银霜微磬）+ 最后 3 秒读秒（3、2、1）
  const prevMainSecRef = useRef<number | null>(null);
  useEffect(() => {
    if (!timerView.running || isPrepping) {
      prevMainSecRef.current = null;
      return;
    }
    const sec = timerView.secondsLeft;
    if (didCrossMidpoint(prevMainSecRef.current, sec, totalSec)) {
      SoundFX.midpoint();
    } else if (
      prevMainSecRef.current !== null &&
      sec !== prevMainSecRef.current &&
      sec >= 1 &&
      sec <= 3
    ) {
      SoundFX.tick();
    }
    prevMainSecRef.current = sec;
  }, [timerView.running, timerView.secondsLeft, isPrepping, totalSec]);

  const handleTimerToggle = () => {
    if (!task) return;
    const wasRunning = timerView.running;
    onTimerChange(toggleDirectiveTimer(timer, task.id, totalSec, Date.now()));
    if (!wasRunning) {
      SoundFX.startTask();
    }
  };

  const handleStartFresh = () => {
    if (!task || totalSec <= 0) return;
    const ts = Date.now();
    setNow(ts);
    onTimerChange(startDirectiveTimerWithPrep(task.id, totalSec, ts));
    SoundFX.startTask();
  };

  const handleSkipPrep = () => {
    if (!task || totalSec <= 0) return;
    const ts = Date.now();
    wasPreppingRef.current = false;
    setNow(ts);
    onTimerChange(startDirectiveTimer(task.id, totalSec, totalSec, ts));
    SoundFX.startTask();
  };

  const handleCancelPrep = () => {
    onTimerChange(null);
  };

  const openTimeEditor = () => {
    if (!task || defaultTotalSec <= 0 || isPrepping) return;
    const nowTs = Date.now();
    if (nowTs - lastOpenTsRef.current < 350) return;
    lastOpenTsRef.current = nowTs;
    SoundFX.unlock();
    setEditingTime(true);
  };

  const isInteractiveTarget = (target: EventTarget | null) =>
    Boolean((target as HTMLElement | null)?.closest('button, input, a, [data-no-dbltap]'));

  const handleCardTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (editingTime || isInteractiveTarget(e.target)) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const ts = Date.now();
    const prev = lastTapRef.current;
    const dx = touch.clientX - prev.x;
    const dy = touch.clientY - prev.y;
    if (ts - prev.ts < 420 && dx * dx + dy * dy < 64 * 64) {
      lastTapRef.current = { ts: 0, x: 0, y: 0 };
      openTimeEditor();
      return;
    }
    lastTapRef.current = { ts, x: touch.clientX, y: touch.clientY };
  };

  const handleCardDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (editingTime || isInteractiveTarget(e.target)) return;
    openTimeEditor();
  };

  const commitTimeEdit = (minutes: number) => {
    if (!task) {
      setEditingTime(false);
      return;
    }
    const nextSec = clampDurationMinutes(minutes) * 60;
    setEditingTime(false);

    // Not started yet: only update local pre-start duration so CTA stays "开始任务"
    if (!timer) {
      setCustomTotalOverride(nextSec === defaultTotalSec ? null : { taskId: task.id, sec: nextSec });
      return;
    }

    const ts = Date.now();
    setNow(ts);
    const nextTimer = overrideDirectiveTimer(timer, task.id, nextSec, ts);
    if (nextTimer) onTimerChange(nextTimer);
  };

  const cancelTimeEdit = () => {
    setEditingTime(false);
  };

  const renderTimeReadout = (className: string) => (
    <span className={`${className} select-none`}>
      {formatCountdownSeconds(timerView.secondsLeft)}
    </span>
  );

  const handleCelebratedComplete = () => {
    if (haloBurst || !timerView.canComplete) return;
    SoundFX.claimReward();
    setHaloBurst(true);
    window.setTimeout(() => {
      setHaloBurst(false);
      onComplete(true);
    }, 840);
  };

  const seqPadded = String(directiveSeq).padStart(3, '0');
  const needsStartFirst = totalSec > 0 && !timer;

  const renderTimerBar = (variant: 'compact' | 'classic', extraClass = '') => {
    if (!task || task.minutes <= 0) return null;

    if (isPrepping) {
      const prepRatio = Math.max(0, Math.min(1, prepSecondsLeft / PREP_COUNTDOWN_SECONDS));
      if (variant === 'classic') {
        return (
          <div className="rounded-xl bg-panel-sub border border-primary/40 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
            <div>
              <div className="text-xs text-glow mb-0.5">准备开始 · 即将计时</div>
              <div className="font-hud tabular-hud text-2xl font-bold leading-none text-glow">
                {formatCountdownSeconds(prepSecondsLeft)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSkipPrep}
                className="btn-hud-ghost min-h-[40px] px-3.5 py-1.5 text-xs font-semibold"
              >
                跳过
              </button>
              <button
                type="button"
                onClick={handleCancelPrep}
                className="btn-hud-ghost min-h-[40px] px-3 py-1.5 text-xs"
              >
                取消
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className={`world-timer-box ${extraClass}`}>
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="font-hud tabular-hud text-xl font-bold leading-none shrink-0 text-glow">
              {formatCountdownSeconds(prepSecondsLeft)}
            </span>
            <div className="h-1.5 flex-1 rounded-full bg-border-subtle overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${Math.round(prepRatio * 100)}%`,
                  background: 'linear-gradient(90deg, var(--primary), var(--primary-bright))'
                }}
              />
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSkipPrep}
              className="btn-hud-ghost min-h-[36px] px-2.5 py-1 text-xs font-semibold"
            >
              跳过
            </button>
            <button
              type="button"
              onClick={handleCancelPrep}
              className="btn-hud-ghost min-h-[36px] px-2.5 py-1 text-xs"
            >
              取消
            </button>
          </div>
        </div>
      );
    }

    if (editingTime) {
      return (
        <InlineDurationRuler
          initialMinutes={clampDurationMinutes(totalSec / 60)}
          defaultMinutes={clampDurationMinutes(task.minutes)}
          variant={variant}
          extraClass={extraClass}
          onConfirm={commitTimeEdit}
          onCancel={cancelTimeEdit}
        />
      );
    }

    const showTimerControls = Boolean(timer);

    if (variant === 'classic') {
      return (
        <div
          title="点击调时或双击卡片临时调整本轮时长"
          className="rounded-xl bg-panel-sub border border-line px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer select-none"
        >
          <div>
            <div className="text-xs text-text-muted mb-0.5">
              计时
              {!timer
                ? ' · 待开始'
                : timerView.running
                  ? ' · 进行中'
                  : timerView.secondsLeft === 0
                    ? ' · 已完成'
                    : ' · 已暂停'}
              {isCustomDuration ? ' · 临时' : ''}
            </div>
            {renderTimeReadout(
              `font-hud tabular-hud text-2xl font-bold leading-none ${
                timerView.secondsLeft === 0 ? 'text-positive' : 'text-glow'
              }`
            )}
          </div>

          {showTimerControls ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTimerToggle}
                className="btn-hud-ghost min-h-[40px] px-3.5 py-1.5 text-xs font-semibold"
              >
                {timerView.buttonLabel}
              </button>
              {timerView.canReset && (
                <button
                  type="button"
                  onClick={() => { setCustomTotalOverride(null); onTimerChange(null); }}
                  className="btn-hud-ghost min-h-[40px] px-3 py-1.5 text-xs"
                >
                  重置
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={openTimeEditor}
              className="btn-hud-ghost min-h-[36px] px-3 py-1 text-xs font-medium shrink-0"
            >
              调时
            </button>
          )}
        </div>
      );
    }

    return (
      <div
        title="点击调时或双击卡片临时调整本轮时长"
        className={`world-timer-box cursor-pointer select-none ${extraClass}`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {renderTimeReadout(
            `font-hud tabular-hud text-xl font-bold leading-none shrink-0 ${
              timerView.secondsLeft === 0 ? 'text-positive' : 'text-glow'
            }`
          )}
          <div className="h-1.5 flex-1 rounded-full bg-border-subtle overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.round(timerView.progressRatio * 100)}%`,
                background: 'linear-gradient(90deg, var(--primary), var(--primary-bright))'
              }}
            />
          </div>
        </div>
        {showTimerControls ? (
          <div className="flex items-center gap-1.5 shrink-0">
            {!timerView.running && timerView.secondsLeft > 0 && (
              <button
                type="button"
                onClick={openTimeEditor}
                className="btn-hud-ghost min-h-[36px] px-2.5 py-1 text-xs font-medium"
              >
                调时
              </button>
            )}
            <button
              type="button"
              onClick={handleTimerToggle}
              className="btn-hud-ghost min-h-[36px] px-2.5 py-1 text-xs font-semibold"
            >
              {timerView.buttonLabel}
            </button>
            {timerView.canReset && (
              <button
                type="button"
                onClick={() => { setCustomTotalOverride(null); onTimerChange(null); }}
                className="btn-hud-ghost min-h-[36px] px-2.5 py-1 text-xs"
              >
                重置
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={openTimeEditor}
            aria-label="调整本轮专注时长"
            className="btn-hud-ghost min-h-[36px] px-2.5 py-1 text-xs font-medium shrink-0"
          >
            调时
          </button>
        )}
      </div>
    );
  };

  const renderActions = (ctaText: string) => {
    const isReadyToComplete = !needsStartFirst && !isPrepping && timerView.canComplete;
    const primaryDisabled =
      haloBurst || isPrepping || (!needsStartFirst && !timerView.canComplete);
    const primaryText = isPrepping
      ? '即将开始计时…'
      : needsStartFirst
        ? '开始任务'
        : timerView.canComplete
          ? ctaText
          : timerView.running
            ? '专注计时中'
            : '已暂停，点上方继续';

    return (
    <div className="pt-0.5 space-y-1.5">
      <button
        type="button"
        disabled={primaryDisabled}
        onClick={needsStartFirst ? handleStartFresh : handleCelebratedComplete}
        className={`btn-hud-primary ${
          isReadyToComplete ? 'btn-hud-primary-complete' : ''
        } w-full py-2.5 px-4 text-sm tracking-wide flex items-center justify-center gap-2`}
      >
        {timerView.canComplete ? <IconBolt className="w-4 h-4" /> : <IconClock className="w-4 h-4" />}
        <span>{primaryText}</span>
      </button>

      {isQueueJumped && onCancelQueueJump ? (
        <button
          type="button"
          onClick={onCancelQueueJump}
          disabled={haloBurst}
          className={`w-full min-h-[44px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
            haloBurst
              ? 'text-text-muted/60 cursor-not-allowed'
              : 'text-glow hover:bg-panel-sub/70'
          }`}
        >
          <IconRefresh className="w-3.5 h-3.5" />
          <span>{hasDeferredTask ? '插队中 · 退回原任务' : '插队中 · 结束插队'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onReroll}
          disabled={rerollExhausted || haloBurst}
          className={`w-full min-h-[44px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
            rerollExhausted || haloBurst
              ? 'text-text-muted/60 cursor-not-allowed'
              : 'text-text-muted hover:text-text-main hover:bg-panel-sub/70'
          }`}
        >
          {!rerollExhausted && <IconRefresh className="w-3.5 h-3.5" />}
          <span className={rerollExhausted ? 'opacity-50' : ''}>
            {rerollExhausted
              ? `今日换签已用完（${rerollMax}/${rerollMax}）`
              : nextRerollCost === 0
                ? `换一条 · 免费（${rerollCount}/${rerollMax}）`
                : `换一条 · 扣 ¥${nextRerollCost}（${rerollCount}/${rerollMax}）`}
          </span>
        </button>
      )}
    </div>
    );
  };

  if (!task) {
    return (
      <section className={`flex-1 flex flex-col justify-center pb-1.5 ${spirit ? 'pt-[98px]' : 'pt-1.5'}`}>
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
              <h2 className="text-xl font-bold text-glow">系统待机</h2>
              <p className="text-sm text-text-muted leading-relaxed">
                当前时间暂无可派发指令，到点进入自动派发
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const intervalText =
    getTaskMinIntervalMinutes(task) > 0
      ? `间隔≥${formatIntervalLabel(getTaskMinIntervalMinutes(task))}`
      : '不限间隔';
  const descSizeClass = task.desc.length > 36 ? 'text-xs leading-[1.45]' : 'text-[13px] leading-snug';

  const hasMedia = Boolean(task.media?.url);

  const renderQianzhuangTimer = () => {
    if (task.minutes <= 0) {
      return (
        <div className="qz-ring-box">
          <div className="qz-ring">
            <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
              <circle cx="66" cy="66" r="58" fill="none" stroke="rgba(var(--primary-rgb),0.22)" strokeWidth="5" />
              <circle cx="66" cy="66" r="58" fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" strokeDasharray="364.4" strokeDashoffset="0" />
            </svg>
            <div className="qz-ring-center">
              <span className="qz-ring-time">随时</span>
              <small>做完即可确认</small>
            </div>
          </div>
        </div>
      );
    }
    if (editingTime) {
      return (
        <InlineDurationRuler
          initialMinutes={clampDurationMinutes(totalSec / 60)}
          defaultMinutes={clampDurationMinutes(task.minutes)}
          variant="compact"
          onConfirm={commitTimeEdit}
          onCancel={cancelTimeEdit}
        />
      );
    }
    const ringRatio = isPrepping
      ? Math.max(0, Math.min(1, prepSecondsLeft / PREP_COUNTDOWN_SECONDS))
      : timerView.progressRatio;
    const ringCirc = 364.4;
    const statusText = isPrepping
      ? '准备开始'
      : !timer
        ? '待执行'
        : timerView.running
          ? '专注中'
          : timerView.secondsLeft === 0
            ? '待确认'
            : '已暂停';
    return (
      <div className="qz-ring-box">
        <div className="qz-ring" title="点击下方调时或双击卡片临时调整本轮时长">
          <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
            <circle cx="66" cy="66" r="58" fill="none" stroke="rgba(var(--primary-rgb),0.2)" strokeWidth="5" />
            <circle
              cx="66" cy="66" r="58" fill="none"
              stroke="var(--primary)" strokeWidth="5" strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringCirc * (1 - ringRatio)}
              style={{ transition: 'stroke-dashoffset 0.4s linear' }}
            />
          </svg>
          <div className="qz-ring-center">
            <span className="qz-ring-time font-hud tabular-hud">
              {formatCountdownSeconds(isPrepping ? prepSecondsLeft : timerView.secondsLeft)}
            </span>
            <small>{statusText}{isCustomDuration ? ' · 临时' : ''}</small>
          </div>
        </div>
        {isPrepping ? (
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleSkipPrep} className="btn-hud-ghost min-h-[38px] px-4 py-1 text-xs font-semibold">跳过</button>
            <button type="button" onClick={handleCancelPrep} className="btn-hud-ghost min-h-[38px] px-4 py-1 text-xs">取消</button>
          </div>
        ) : timer ? (
          <div className="flex items-center gap-2">
            {!timerView.running && timerView.secondsLeft > 0 && (
              <button
                type="button"
                onClick={openTimeEditor}
                className="btn-hud-ghost min-h-[38px] px-3.5 py-1 text-xs font-medium"
              >
                调时
              </button>
            )}
            <button type="button" onClick={handleTimerToggle} className="btn-hud-ghost min-h-[38px] px-4 py-1 text-xs font-semibold">
              {timerView.buttonLabel}
            </button>
            {timerView.canReset && (
              <button
                type="button"
                onClick={() => { setCustomTotalOverride(null); onTimerChange(null); }}
                className="btn-hud-ghost min-h-[38px] px-3.5 py-1 text-xs"
              >
                重置
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openTimeEditor}
              aria-label="调整本轮专注时长"
              className="btn-hud-ghost min-h-[38px] px-3.5 py-1 text-xs font-medium"
            >
              调整时长
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderQianzhuangLayout = () => (
    <div
      onDoubleClick={handleCardDoubleClick}
      onTouchEnd={handleCardTouchEnd}
      className="qz-card relative touch-manipulation"
    >
      <div className="qz-card-head">
        <span>宿主指令</span>
        <span className="font-hud tabular-hud">第 {seqPadded} 号</span>
      </div>

      <div className="qz-ding">叮！{hostName || '宿主'}，请接令——</div>

      <h2 className="qz-task-title">{task.title}</h2>
      {task.desc && <p className={`text-text-sub break-words ${descSizeClass}`}>{task.desc}</p>}

      <div className="qz-reward-row">
        <span className="qz-reward-label">赏 金</span>
        <span className="qz-reward font-hud tabular-hud">
          +¥{Math.round(reward).toLocaleString('zh-CN')}
          {streakMult > 1 && <span className="qz-reward-mult">×{streakMult}</span>}
        </span>
      </div>
      <div className="qz-meta font-hud tabular-hud">
        {task.minutes > 0 ? `${Math.round(totalSec / 60)} 分钟专注 · ¥${task.ratePerMin}/分` : '即时赏金'}
        {' · '}{intervalText}
      </div>

      {hasMedia && task.media ? (
        <>
          <div className="qz-demo-wrap relative">
            <TaskMediaStage media={task.media} title={task.title} centered />
          </div>
          {renderTimerBar('compact')}
        </>
      ) : (
        renderQianzhuangTimer()
      )}

      <div className="qz-perf" aria-hidden="true" />
      <div className="qz-ticket-foot">
        <span>系统结算</span>
        <span>{hasMedia ? '照演示节奏做' : '逾期作废 · 系统回收'}</span>
      </div>

      {haloBurst && (
        <>
          <div className="qz-stamp" aria-hidden="true">已结算</div>
          <div className="qz-reward-pop font-hud tabular-hud" aria-hidden="true">
            +¥{Math.round(reward).toLocaleString('zh-CN')}
          </div>
          <div className="qz-coins" aria-hidden="true">
            {COIN_DROPS.map((c, i) => (
              <span
                key={i}
                style={
                  {
                    left: `${c.left}%`,
                    width: `${c.size}px`,
                    height: `${c.size}px`,
                    animationDelay: `${c.delay}s`,
                    '--coin-drift': `${c.drift}px`
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        </>
      )}

      <div className="qz-actions">{renderActions('确认完成')}</div>
    </div>
  );

  return (
    <section className={`flex-1 flex flex-col justify-start py-1.5 ${spirit ? 'pt-1' : ''}`}>
      <StarlightBurstCanvas active={haloBurst} spirit={spirit} />
      <div className="qz-stats-row">
        <span>
          连胜 <b>{streak} 次</b>
          {streakMult > 1 ? <b className="text-glow ml-1 font-hud tabular-hud">×{streakMult}</b> : null}
          {' · '}累计 <b>{completed} 笔</b>
        </span>
        {previewBanner ? (
          <button
            type="button"
            onClick={previewBanner.onBack}
            className="px-2.5 py-0.5 rounded-full bg-primary text-btn-ink text-[11px] font-bold shadow-sm active:scale-95 transition"
          >
            {previewBanner.label} · 返回我的
          </button>
        ) : (
          <span>今日入账 <b className="font-hud tabular-hud text-positive">¥{Math.round(todayIncome).toLocaleString('zh-CN')}</b></span>
        )}
      </div>
      <div className="hud-float-stage relative">
        <TaskCardSpirit
          spirit={spirit}
          mood={spiritMood}
          dispatchKey={`${task.id}-${directiveSeq}`}
          isPreview={isSpiritPreview}
          celebrating={haloBurst}
          onTap={onSpiritTap}
        />
        <div
          key={`${task.id}-${directiveSeq}`}
          className="animate-dispatch-pop"
        >
          {renderQianzhuangLayout()}
        </div>
      </div>
    </section>
  );
}
