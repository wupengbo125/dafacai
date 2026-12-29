'use client';

import { useEffect, useRef, useState } from 'react';
import { SoundFX } from '@/lib/sound';
import {
  calcStreakMultiplier,
  calcTaskRewardWithStreak,
  formatIntervalLabel,
  getSkinVisualKey,
  getTaskMinIntervalMinutes,
  getThemeOption,
  rerollCost,
  type SpiritKey,
  type StyleTheme,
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
import { isWorldLabTheme } from '@/components/BackgroundLayers';
import { InlineDurationRuler } from '@/components/InlineDurationRuler';
import { TaskMediaStage } from '@/components/TaskMediaStage';

export interface DirectiveTerminalProps {
  hostName: string;
  completed: number;
  streak: number;
  directiveSeq: number;
  timer: TimerState | null;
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
  isQueueJumped?: boolean;
  hasDeferredTask?: boolean;
  onCancelQueueJump?: () => void;
  onTimerDone: () => void;
  onTimerChange: (timer: TimerState | null) => void;
}

const WORLD_CARD_BADGES: Record<string, string> = {
  halo: '碎钻粉紫 · PRISM',
  canola: '樱雾粉霞 · SAKURA',
  cow: '星梦浅紫 · LAVENDER',
  cloud: '极光晨雾 · AURORA',
  amethyst: '灰紫星谕 · AMETHYST'
};

export function DirectiveTerminal({
  hostName,
  completed,
  streak,
  directiveSeq,
  timer: rawTimer,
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
  const streakTag = streakMult > 1 ? `${streak} (×${streakMult})` : `${streak}`;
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
    const visualStyle = getSkinVisualKey(activeStyle);
    if (spirit || visualStyle === 'lab_halo') {
      setHaloBurst(true);
      window.setTimeout(() => {
        setHaloBurst(false);
        onComplete();
      }, 960);
    } else {
      onComplete();
    }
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
              className="btn-hud-ghost min-h-[34px] px-2.5 py-1 text-xs font-semibold"
            >
              跳过
            </button>
            <button
              type="button"
              onClick={handleCancelPrep}
              className="btn-hud-ghost min-h-[34px] px-2 py-1 text-xs"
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
          title="双击卡片或计时框临时调整本轮时长"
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

          {showTimerControls && (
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
          )}
        </div>
      );
    }

    return (
      <div
        title="双击卡片或计时框临时调整本轮时长"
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
        {showTimerControls && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleTimerToggle}
              className="btn-hud-ghost min-h-[34px] px-2.5 py-1 text-xs font-semibold"
            >
              {timerView.buttonLabel}
            </button>
            {timerView.canReset && (
              <button
                type="button"
                onClick={() => { setCustomTotalOverride(null); onTimerChange(null); }}
                className="btn-hud-ghost min-h-[34px] px-2 py-1 text-xs"
              >
                重置
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderActions = (ctaText: string) => {
    const isReadyToComplete = !needsStartFirst && !isPrepping && timerView.canComplete;
    const primaryDisabled =
      haloBurst || isPrepping || (!needsStartFirst && !timerView.canComplete);
    const primaryText = isPrepping
      ? `准备中 · ${prepSecondsLeft} 秒后开始计时`
      : needsStartFirst
        ? `开始任务 · 完成后入账 ¥${reward}`
        : timerView.canComplete
          ? ctaText
          : timerView.running
            ? `计时中 · ${formatCountdownSeconds(timerView.secondsLeft)} 后可确认`
            : `已暂停 · 剩余 ${formatCountdownSeconds(timerView.secondsLeft)}`;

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
          className={`w-full min-h-[32px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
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
          className={`w-full min-h-[32px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
            rerollExhausted || haloBurst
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

  const intervalText =
    getTaskMinIntervalMinutes(task) > 0
      ? `间隔≥${formatIntervalLabel(getTaskMinIntervalMinutes(task))}`
      : '不限间隔';
  const descSizeClass = task.desc.length > 36 ? 'text-xs leading-[1.45]' : 'text-[13px] leading-snug';

  const visualStyle = getSkinVisualKey(activeStyle);
  const useCompactCard = isWorldLabTheme(activeStyle) || visualStyle === 'amethyst';
  const activeRarity = getThemeOption(activeStyle).rarity;
  const isMythicSkin = activeRarity === 'legendary' || activeRarity === 'mythic';
  const mythicSparkles = isMythicSkin ? (
    <div className="mythic-sparkles" aria-hidden="true">
      <span className="mythic-spark mythic-spark-1" />
      <span className="mythic-spark mythic-spark-2" />
      <span className="mythic-spark mythic-spark-3" />
      <span className="mythic-spark mythic-spark-4" />
    </div>
  ) : null;

  const hasMedia = Boolean(task.media?.url);

  const renderCelestialLayout = () => (
    <div
      onDoubleClick={handleCardDoubleClick}
      onTouchEnd={handleCardTouchEnd}
      className={`hud-frame-body ${hasMedia ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'} relative text-center touch-manipulation`}
    >
      <div className="holo-scanner" aria-hidden="true" />
      <span className="hud-corner hud-corner-tl" aria-hidden="true" />
      <span className="hud-corner hud-corner-tr" aria-hidden="true" />
      <span className="hud-corner hud-corner-bl" aria-hidden="true" />
      <span className="hud-corner hud-corner-br" aria-hidden="true" />

      <div className="flex justify-center">
        <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-panel-sub/80 border border-line text-[11px] text-text-sub font-hud tabular-hud">
          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
          <span>#{seqPadded}</span>
          <span>·</span>
          <span>已执行 {completed}</span>
          <span>·</span>
          <span className="text-positive">连胜 {streakTag}</span>
        </span>
      </div>

      <div className="space-y-1.5 pt-0.5">
        <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
          {task.title}
        </h2>
        <p className={`text-text-sub max-w-[320px] mx-auto break-words ${descSizeClass}`}>
          {task.desc}
        </p>
      </div>

      {task.media && <TaskMediaStage media={task.media} title={task.title} centered />}

      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-panel-sub/80 border border-line mx-auto font-hud tabular-hud">
        <span className="text-[11px] text-text-muted">
          {task.minutes > 0 ? `${task.minutes} 分钟专注` : '即时赏金'}
        </span>
        <span className="text-lg font-bold text-positive">+¥{reward}</span>
        {streakMult > 1 && <span className="text-[10px] font-semibold text-glow">×{streakMult}</span>}
      </div>

      {renderTimerBar('compact', 'text-left')}
      {renderActions(`完成并入账 ¥${reward}`)}
    </div>
  );

  const renderClassicLayout = () => (
    <div
      onDoubleClick={handleCardDoubleClick}
      onTouchEnd={handleCardTouchEnd}
      className={`hud-frame-body ${hasMedia ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'} relative touch-manipulation`}
    >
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
          已执行 <b className="text-text-main">{completed}</b> · 连胜{' '}
          <b className="text-positive">{streak}</b>
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-semibold tracking-wide text-glow">
          【叮！{hostName || '宿主'}，新任务已派发】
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
            <span className="px-2 py-1 rounded-lg text-xs font-medium bg-primary/12 text-glow">
              {intervalText}
            </span>
          </span>
          <span className="inline-flex items-baseline gap-1.5 shrink-0 font-hud tabular-hud">
            {task.minutes > 0 && (
              <span className="text-[11px] text-text-muted">¥{task.ratePerMin}/分</span>
            )}
            <span className="text-sm font-bold text-positive">+¥{reward}</span>
          </span>
        </div>

        <div className={hasMedia ? 'space-y-1.5' : 'space-y-2 pt-0.5'}>
          <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
            {task.title}
          </h2>
          <p className={`text-text-sub break-words ${descSizeClass}`}>{task.desc}</p>
        </div>

        {task.media && <TaskMediaStage media={task.media} title={task.title} />}

        {renderTimerBar('classic')}
      </div>

      {renderActions(`确认完成 · 入账 ¥${reward}`)}
    </div>
  );

  const renderWorldLabCard = () => {
    const slug = visualStyle.startsWith('lab_') ? visualStyle.slice(4) : visualStyle;
    const badge = WORLD_CARD_BADGES[slug] || '世界实验室';

    return (
      <div
        onDoubleClick={handleCardDoubleClick}
        onTouchEnd={handleCardTouchEnd}
        className={`world-card world-card-${slug} ${hasMedia ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'} relative touch-manipulation`}
      >
        {mythicSparkles}

        <div className="flex items-center justify-between gap-2 pb-2 border-b border-line relative z-[1]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            <span className="text-[11px] font-semibold tracking-[0.12em] text-glow truncate">
              {badge}
            </span>
          </div>
          <span className="text-[11px] font-hud tabular-hud text-text-muted shrink-0">
            完成 <b className="text-text-main">{completed}</b> · 连胜{' '}
            <b className="text-positive">{streakTag}</b>
          </span>
        </div>

        <div className="space-y-1.5 relative z-[1]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
              <span>{task.minutes > 0 ? `${task.minutes} 分钟` : '即时确认'}</span>
              <span>· {intervalText}</span>
            </span>
            <span className="inline-flex items-baseline gap-1 font-hud tabular-hud shrink-0">
              <span className="text-xl font-bold text-positive leading-none">+¥{reward}</span>
              {streakMult > 1 && (
                <span className="text-[10px] font-semibold text-glow">×{streakMult}</span>
              )}
            </span>
          </div>

          <h2 className="text-[20px] font-bold leading-snug tracking-tight text-text-main">
            {task.title}
          </h2>
          {task.desc && <p className={`text-text-sub break-words ${descSizeClass}`}>{task.desc}</p>}
        </div>

        {task.media && <TaskMediaStage media={task.media} title={task.title} className="relative z-[1]" />}

        {renderTimerBar('compact', 'relative z-[1]')}
        <div className="relative z-[1]">{renderActions(`确认完成 · 入账 ¥${reward}`)}</div>
      </div>
    );
  };

  return (
    <section className={`flex-1 flex flex-col justify-center py-1.5 ${spirit ? 'pt-1' : ''}`}>
      <StarlightBurstCanvas active={haloBurst} spirit={spirit} />
      <div className="hud-float-stage relative">
        <TaskCardSpirit
          spirit={spirit}
          mood={spiritMood}
          dispatchKey={`${task.id}-${directiveSeq}`}
          isPreview={isSpiritPreview}
          celebrating={haloBurst}
          onTap={onSpiritTap}
        />
        {useCompactCard ? (
          <div
            key={`${task.id}-${directiveSeq}-${activeStyle}`}
            className="animate-dispatch-pop"
          >
            {renderWorldLabCard()}
          </div>
        ) : (
          <div
            key={`${task.id}-${directiveSeq}-${activeStyle}`}
            className="hud-frame-wrap hud-frame-strong hud-floating-panel animate-dispatch-pop"
          >
            {mythicSparkles}
            {visualStyle === 'celestial' ? renderCelestialLayout() : renderClassicLayout()}
          </div>
        )}
      </div>
      <div className="hud-float-shadow" aria-hidden="true" />
    </section>
  );
}
