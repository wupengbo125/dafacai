'use client';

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
  clampDurationMinutes,
  completeDirectiveTimer,
  computeTimerView,
  didCrossMidpoint,
  overrideDirectiveTimer,
  resolveTaskTimer,
  startDirectiveTimer,
  startDirectiveTimerWithPrep,
  toggleDirectiveTimer
} from '@/lib/directive-timer';
import { IconBolt, IconClock, IconRefresh } from '@/components/Icons';
import { StarlightBurstCanvas, TaskCardSpirit, type CompanionMood } from '@/components/SpiritCompanion';
import { InlineDurationRuler } from '@/components/InlineDurationRuler';
import { FlipCountdownClock } from '@/components/FlipCountdownClock';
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

  const [now, setNow] = useState(() => Date.now());
  const [haloBurst, setHaloBurst] = useState(false);
  const [editingTime, setEditingTime] = useState(false);
  const [peekFront, setPeekFront] = useState(false);
  const lastTapRef = useRef<{ ts: number; x: number; y: number }>({ ts: 0, x: 0, y: 0 });
  const lastOpenTsRef = useRef(0);
  const timerView = computeTimerView(timer, totalSec, now);

  useEffect(() => {
    setEditingTime(false);
    setPeekFront(false);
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
    setPeekFront(false);
      return;
    }
    const nextSec = clampDurationMinutes(minutes) * 60;
    setEditingTime(false);
    setPeekFront(false);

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
    setPeekFront(false);
  };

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

  const renderActions = (ctaText: string) => {
    const isReadyToComplete = !needsStartFirst && !isPrepping && timerView.canComplete;
    const isCountingDown = Boolean(timer && !isPrepping && !timerView.canComplete);
    const primaryDisabled = haloBurst;
    const primaryText = isPrepping
      ? '立即开始'
      : needsStartFirst
        ? '开始任务'
        : timerView.canComplete
          ? ctaText
          : timerView.running
            ? '暂停'
            : '继续';

    const handlePrimaryClick = () => {
      if (isPrepping) {
        handleSkipPrep();
      } else if (needsStartFirst) {
        handleStartFresh();
      } else if (timerView.canComplete) {
        handleCelebratedComplete();
      } else {
        handleTimerToggle();
      }
    };

    return (
    <div className="pt-0.5 space-y-1.5">
      <button
        type="button"
        disabled={primaryDisabled}
        onClick={handlePrimaryClick}
        className={`btn-hud-primary ${
          isReadyToComplete ? 'btn-hud-primary-complete' : ''
        } w-full py-2.5 px-4 text-sm tracking-wide flex items-center justify-center gap-2`}
      >
        {isReadyToComplete ? <IconBolt className="w-4 h-4" /> : <IconClock className="w-4 h-4" />}
        <span>{primaryText}</span>
      </button>

      {isPrepping ? (
        <button
          type="button"
          onClick={handleCancelPrep}
          disabled={haloBurst}
          className="w-full min-h-[44px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 text-text-muted hover:text-text-main hover:bg-panel-sub/70"
        >
          <span>取消</span>
        </button>
      ) : isCountingDown && timerView.canReset ? (
        <button
          type="button"
          onClick={() => { setCustomTotalOverride(null); onTimerChange(null); }}
          disabled={haloBurst}
          className="w-full min-h-[44px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 text-text-muted hover:text-text-main hover:bg-panel-sub/70"
        >
          <span>重置</span>
        </button>
      ) : isQueueJumped && onCancelQueueJump ? (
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

  const isFocusActive = task.minutes > 0 && (isPrepping || Boolean(timer));
  const isFlipped = isFocusActive && !peekFront;
  const DEFAULT_BOILERPLATE_DESC = '按指令认真执行，完成后自动抽下一条。';
  const showCustomDesc = Boolean(task.desc && task.desc.trim() && task.desc.trim() !== DEFAULT_BOILERPLATE_DESC);
  const canEditDuration = !isPrepping && (!timer || (!timerView.running && timerView.secondsLeft > 0));

  const renderCelebrationOverlay = () =>
    haloBurst ? (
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
    ) : null;

  const renderFocusActions = () => {
    const isReadyToComplete = !needsStartFirst && !isPrepping && timerView.canComplete;
    const isPaused = Boolean(timer && !isPrepping && !timerView.running && timerView.secondsLeft > 0);
    const primaryText = isPrepping
      ? '立即开始'
      : isReadyToComplete
        ? `确认完成 · +¥${Math.round(reward).toLocaleString('zh-CN')}`
        : timerView.running
          ? '暂停'
          : '继续';

    const handlePrimary = () => {
      if (isPrepping) handleSkipPrep();
      else if (isReadyToComplete) handleCelebratedComplete();
      else handleTimerToggle();
    };

    return (
      <div className="pt-0.5 space-y-1.5">
        <button
          type="button"
          disabled={haloBurst}
          onClick={handlePrimary}
          className={`btn-hud-primary ${
            isReadyToComplete ? 'btn-hud-primary-complete' : ''
          } w-full py-2.5 px-4 text-sm tracking-wide flex items-center justify-center gap-2`}
        >
          {isReadyToComplete ? <IconBolt className="w-4 h-4" /> : <IconClock className="w-4 h-4" />}
          <span>{primaryText}</span>
        </button>

        {isPrepping ? (
          <button
            type="button"
            onClick={handleCancelPrep}
            disabled={haloBurst}
            className="w-full min-h-[40px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center text-text-muted hover:text-text-main hover:bg-panel-sub/70"
          >
            取消
          </button>
        ) : (
          <div className="flex items-center justify-center gap-2">
            {isPaused && (
              <button
                type="button"
                onClick={openTimeEditor}
                disabled={haloBurst}
                className="flex-1 min-h-[40px] px-3 py-1 rounded-xl text-xs font-medium transition-colors text-text-muted hover:text-text-main hover:bg-panel-sub/70"
              >
                调整时长
              </button>
            )}
            {timerView.canReset && (
              <button
                type="button"
                onClick={() => {
                  setCustomTotalOverride(null);
                  setPeekFront(false);
                  onTimerChange(null);
                }}
                disabled={haloBurst}
                className="flex-1 min-h-[40px] px-3 py-1 rounded-xl text-xs font-medium transition-colors text-text-muted hover:text-text-main hover:bg-panel-sub/70"
              >
                重置
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderQianzhuangLayout = () => (
    <div className="qz-flip-stage">
      <div className={`qz-flip-inner ${isFlipped ? 'is-flipped' : ''}`}>
        {/* 正面：接令面（干净赏金任务卡，不塞静止小翻页块） */}
        <div
          onDoubleClick={handleCardDoubleClick}
          onTouchEnd={handleCardTouchEnd}
          aria-hidden={isFlipped}
          className={`qz-card qz-flip-face qz-flip-face-front relative touch-manipulation ${
            isFlipped ? 'pointer-events-none' : ''
          }`}
        >
          <div>
            <div className="flex items-baseline justify-between gap-2.5">
              <h2 className="qz-task-title min-w-0 truncate">{task.title}</h2>
              <span className="qz-reward-inline font-hud tabular-hud shrink-0">
                +¥{Math.round(reward).toLocaleString('zh-CN')}
                {streakMult > 1 && <span className="qz-reward-mult">×{streakMult}</span>}
              </span>
            </div>

            {showCustomDesc && (
              <p className={`text-text-sub break-words mt-1 ${descSizeClass}`}>{task.desc}</p>
            )}

            <div className="flex items-center justify-between gap-2 mt-1.5">
              <div className="qz-meta font-hud tabular-hud truncate">
                {task.minutes > 0 ? `${Math.round(totalSec / 60)} 分钟 · ¥${task.ratePerMin}/分` : '即时赏金'}
                {' · '}{intervalText}
              </div>
              {task.minutes > 0 && canEditDuration && !editingTime && (
                <button
                  type="button"
                  onClick={openTimeEditor}
                  className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full border border-line bg-panel-sub text-text-sub hover:text-text-main transition"
                >
                  调时
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center my-2">
            {editingTime && !isFlipped ? (
              <InlineDurationRuler
                initialMinutes={clampDurationMinutes(totalSec / 60)}
                defaultMinutes={clampDurationMinutes(task.minutes)}
                variant="compact"
                onConfirm={commitTimeEdit}
                onCancel={cancelTimeEdit}
              />
            ) : hasMedia && task.media ? (
              <div className="qz-demo-wrap is-front relative">
                <TaskMediaStage media={task.media} title={task.title} centered />
              </div>
            ) : task.minutes <= 0 ? (
              <div className="flip-instant-pill">
                <span className="flip-status-dot is-done" aria-hidden="true" />
                <span className="text-sm font-semibold text-text-main">即时任务</span>
                <span className="text-xs text-text-muted">· 做完即可确认</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={canEditDuration ? openTimeEditor : undefined}
                className="qz-front-duration-stage"
                title={canEditDuration ? '点击调整专注时长' : undefined}
              >
                <span className="qz-front-duration-num font-hud tabular-hud">
                  {Math.round(totalSec / 60)}
                  <small>分钟</small>
                </span>
                <span className="qz-front-duration-sub">
                  {customTotalOverride !== null ? '已临时调时 · 点开始进入翻页专注' : '点开始进入翻页专注'}
                </span>
              </button>
            )}
          </div>

          <div>
            <div className="qz-perf" aria-hidden="true" />
            <div className="qz-actions">
              {isFocusActive ? (
                <div className="pt-0.5 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setPeekFront(false)}
                    className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-wide flex items-center justify-center gap-2"
                  >
                    <IconClock className="w-4 h-4" />
                    <span>返回专注计时</span>
                  </button>
                </div>
              ) : (
                renderActions('确认完成')
              )}
            </div>
          </div>

          {!isFlipped && renderCelebrationOverlay()}
        </div>

        {/* 背面：专注翻页面（省掉冗余文字，突出大翻页时钟 + 动作图 + 克制操作区） */}
        <div
          aria-hidden={!isFlipped}
          className={`qz-card qz-flip-face qz-flip-face-back relative touch-manipulation ${
            !isFlipped ? 'pointer-events-none' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-text-main truncate">{task.title}</span>
              <span className="text-xs font-bold font-hud tabular-hud text-glow shrink-0">
                +¥{Math.round(reward).toLocaleString('zh-CN')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPeekFront(true)}
              className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full border border-line bg-panel-sub text-text-sub hover:text-text-main transition"
            >
              翻回正面
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center gap-3 my-2">
            {editingTime && isFlipped ? (
              <div className="w-full">
                <InlineDurationRuler
                  initialMinutes={clampDurationMinutes(totalSec / 60)}
                  defaultMinutes={clampDurationMinutes(task.minutes)}
                  variant="compact"
                  onConfirm={commitTimeEdit}
                  onCancel={cancelTimeEdit}
                />
              </div>
            ) : (
              <>
                {hasMedia && task.media && (
                  <div className="qz-demo-wrap is-focus relative w-full">
                    <TaskMediaStage media={task.media} title={task.title} centered />
                  </div>
                )}
                <div className={`flip-timer-box ${hasMedia ? 'is-focus-media' : 'is-focus-solo'}`}>
                  <FlipCountdownClock
                    secondsLeft={isPrepping ? prepSecondsLeft : timerView.secondsLeft}
                    running={timerView.running}
                    isPrepping={isPrepping}
                    onEditDuration={canEditDuration ? openTimeEditor : undefined}
                  />
                </div>
              </>
            )}
          </div>

          <div>
            <div className="qz-perf" aria-hidden="true" />
            <div className="qz-actions">{renderFocusActions()}</div>
          </div>

          {isFlipped && renderCelebrationOverlay()}
        </div>
      </div>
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
