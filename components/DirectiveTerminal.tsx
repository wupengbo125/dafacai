'use client';

import { useEffect, useRef, useState } from 'react';
import {
  calcStreakMultiplier,
  calcTaskRewardWithStreak,
  formatIntervalLabel,
  getSkinVisualKey,
  getTaskMinIntervalMinutes,
  getThemeOption,
  rerollCost,
  type HostState,
  type SpiritKey,
  type StyleTheme,
  type TaskItem,
  type TimerState
} from '@/lib/host-data';
import { IconBolt, IconClock, IconRefresh } from '@/components/Icons';
import { StarlightBurstCanvas, TaskCardSpirit, type CompanionMood } from '@/components/SpiritCompanion';
import { isWorldLabTheme } from '@/components/BackgroundLayers';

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
  const timer =
    task && state.timer && state.timer.taskId === task.id && state.timer.totalSec === totalSec
      ? state.timer
      : null;
  const running = !!(timer && timer.endsAt);
  const [now, setNow] = useState(() => Date.now());
  const [haloBurst, setHaloBurst] = useState(false);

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
  const seqShort = String(state.directiveSeq).padStart(2, '0');

  const needsStartFirst = totalSec > 0 && !timer;

  const renderActions = (ctaText: string) => (
    <div className="pt-0.5 space-y-1.5">
      <button
        type="button"
        disabled={haloBurst}
        onClick={needsStartFirst ? () => startTimer(totalSec) : handleCelebratedComplete}
        className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-wide flex items-center justify-center gap-2"
      >
        {needsStartFirst ? <IconClock className="w-4 h-4" /> : <IconBolt className="w-4 h-4" />}
        <span>{needsStartFirst ? `开始任务 · 完成后入账 ¥${reward}` : ctaText}</span>
      </button>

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
    </div>
  );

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

  // 1) 赛博青瓷战术（jade）：分栏遥测驾驶舱 + 实时信号柱 + 横向扫描进度计时条
  const renderJadeLayout = () => (
    <div className="hud-frame-body p-4 space-y-3 relative">
      <div className="holo-scanner" aria-hidden="true" />
      <span className="hud-corner hud-corner-tl" aria-hidden="true" />
      <span className="hud-corner hud-corner-tr" aria-hidden="true" />
      <span className="hud-corner hud-corner-bl" aria-hidden="true" />
      <span className="hud-corner hud-corner-br" aria-hidden="true" />

      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-line">
        <div className="flex items-center gap-2">
          <span className="signal-bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="font-hud text-[11px] font-semibold tracking-[0.18em] text-glow">
            TACTICAL // #{seqPadded}
          </span>
        </div>
        <span className="text-[11px] font-hud tabular-hud text-text-muted">
          完成 <b className="text-text-main">{state.completed}</b> · 连胜 <b className="text-positive">{streakTag}</b>
        </span>
      </div>

      {/* 左右分栏遥测舱 */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-panel-sub/90 border border-line px-3 py-2.5">
          <div className="text-[10px] font-hud tracking-[0.14em] text-text-muted">赏金回报</div>
          <div className="flex items-baseline gap-1.5 mt-1 font-hud tabular-hud">
            <span className="text-xl font-bold text-positive leading-none">+¥{reward}</span>
            {task.minutes > 0 && <span className="text-[11px] text-text-muted">¥{task.ratePerMin}/分</span>}
          </div>
        </div>
        <div className="rounded-lg bg-panel-sub/90 border border-line px-3 py-2.5">
          <div className="text-[10px] font-hud tracking-[0.14em] text-text-muted">执行时长</div>
          <div className="text-xs font-semibold text-glow mt-1.5 font-hud tabular-hud truncate">
            {task.minutes > 0 ? `${task.minutes} 分钟` : '即时确认'}
          </div>
        </div>
      </div>

      <div className="space-y-1.5 py-1">
        <div className="text-[11px] font-hud tracking-wider text-text-muted">
          宿主：{state.name || '宿主'} ·{' '}
          {getTaskMinIntervalMinutes(task) > 0
            ? `间隔≥${formatIntervalLabel(getTaskMinIntervalMinutes(task))}`
            : '不限间隔'}
        </div>
        <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
          {task.title}
        </h2>
        <p className={`text-text-sub break-words ${task.desc.length > 36 ? 'text-xs leading-[1.45]' : 'text-[13px] leading-snug'}`}>{task.desc}</p>
      </div>

      {task.minutes > 0 && (
        <div className="rounded-lg bg-panel-sub/90 border border-line p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-hud tracking-[0.14em] text-text-muted">
                COUNTDOWN {running ? '· ACTIVE' : ''}
              </div>
              <div className={`font-hud tabular-hud text-2xl font-bold leading-none mt-1 ${secondsLeft === 0 ? 'text-positive' : 'text-glow'}`}>
                {formatSeconds(secondsLeft)}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={handleTimerToggle} className="btn-hud-ghost min-h-[38px] px-3 text-xs font-semibold">
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button type="button" onClick={() => onTimerChange(null)} className="btn-hud-ghost min-h-[38px] px-2.5 text-xs">
                  重置
                </button>
              )}
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-bg-base/70 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </div>
        </div>
      )}

      {renderActions(`确认完成 · 入账 ¥${reward}`)}
    </div>
  );

  // 2) 雾岚空间（celestial）：居中悬浮玻璃剧场 + 圆形光环倒计时
  const renderCelestialLayout = () => (
    <div className="hud-frame-body p-4 space-y-3 relative text-center">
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
          <span>已执行 {state.completed}</span>
          <span>·</span>
          <span className="text-positive">连胜 {streakTag}</span>
        </span>
      </div>

      <div className="space-y-1.5 pt-0.5">
        <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
          {task.title}
        </h2>
        <p className={`text-text-sub max-w-[320px] mx-auto break-words ${task.desc.length > 36 ? 'text-xs leading-[1.45]' : 'text-[13px] leading-relaxed'}`}>
          {task.desc}
        </p>
      </div>

      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-panel-sub/80 border border-line mx-auto font-hud tabular-hud">
        <span className="text-[11px] text-text-muted">
          {task.minutes > 0 ? `${task.minutes} 分钟专注` : '即时赏金'}
        </span>
        <span className="text-lg font-bold text-positive">+¥{reward}</span>
        {streakMult > 1 && <span className="text-[10px] font-semibold text-glow">×{streakMult}</span>}
      </div>

      {task.minutes > 0 && (
        <div className="world-timer-box text-left">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className={`font-hud tabular-hud text-xl font-bold leading-none shrink-0 ${secondsLeft === 0 ? 'text-positive' : 'text-glow'}`}>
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
            <button type="button" onClick={handleTimerToggle} className="btn-hud-ghost min-h-[34px] px-3 py-1 text-xs font-semibold">
              {timerBtnLabel}
            </button>
            {(secondsLeft < totalSec || running) && (
              <button type="button" onClick={() => onTimerChange(null)} className="btn-hud-ghost min-h-[34px] px-2.5 py-1 text-xs">
                重置
              </button>
            )}
          </div>
        </div>
      )}

      {renderActions(`完成并入账 ¥${reward}`)}
    </div>
  );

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
          <b className="text-positive">{state.streak}</b>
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
            <span className="px-2 py-1 rounded-lg text-xs font-medium bg-primary/12 text-glow">
              {getTaskMinIntervalMinutes(task) > 0
                ? `间隔≥${formatIntervalLabel(getTaskMinIntervalMinutes(task))}`
                : '不限间隔'}
            </span>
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
          <p className={`text-text-sub break-words ${task.desc.length > 36 ? 'text-xs leading-[1.45]' : 'text-[13px] leading-snug'}`}>{task.desc}</p>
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

  const handleCelebratedComplete = () => {
    if (haloBurst) return;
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

  const renderWorldLabCard = () => {
    const visualStyle = getSkinVisualKey(activeStyle);
    const slug = visualStyle.startsWith('lab_') ? visualStyle.slice(4) : visualStyle;
    const metaMap: Record<string, { badge: string; seal?: string }> = {
      halo: { badge: '碎钻粉紫 · PRISM' },
      canola: { badge: '樱雾粉霞 · SAKURA' },
      cow: { badge: '星梦浅紫 · LAVENDER' },
      cloud: { badge: '极光晨雾 · AURORA' },
      amethyst: { badge: '灰紫星谕 · AMETHYST' }
    };
    const meta = metaMap[slug] || { badge: '世界实验室' };

    return (
      <div className={`world-card world-card-${slug} p-4 space-y-3 relative`}>
        {mythicSparkles}
        {slug === 'guofeng' && <div className="world-guofeng-inner-border" aria-hidden="true" />}

        {/* 顶栏：世界徽章 + 战绩 */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-line relative z-[1]">
          <div className="flex items-center gap-2 min-w-0">
            {meta.seal ? (
              <span className="world-guofeng-seal shrink-0">{meta.seal}</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            )}
            <span className="text-[11px] font-semibold tracking-[0.12em] text-glow truncate">
              {meta.badge}
            </span>
          </div>
          <span className="text-[11px] font-hud tabular-hud text-text-muted shrink-0">
            完成 <b className="text-text-main">{state.completed}</b> · 连胜{' '}
            <b className="text-positive">{streakTag}</b>
          </span>
        </div>

        {/* 主体：任务标题 + 赏金 */}
        <div className="space-y-1.5 relative z-[1]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
              <span>{task.minutes > 0 ? `${task.minutes} 分钟` : '即时确认'}</span>
              <span>
                ·{' '}
                {getTaskMinIntervalMinutes(task) > 0
                  ? `间隔≥${formatIntervalLabel(getTaskMinIntervalMinutes(task))}`
                  : '不限间隔'}
              </span>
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
          {task.desc && (
            <p className={`text-text-sub break-words ${task.desc.length > 36 ? 'text-xs leading-[1.45]' : 'text-[13px] leading-snug'}`}>{task.desc}</p>
          )}
        </div>

        {/* 紧凑单行计时区 */}
        {task.minutes > 0 && (
          <div className="world-timer-box relative z-[1]">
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
                className="btn-hud-ghost min-h-[34px] px-2.5 py-1 text-xs font-semibold"
              >
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button
                  type="button"
                  onClick={() => onTimerChange(null)}
                  className="btn-hud-ghost min-h-[34px] px-2 py-1 text-xs"
                >
                  重置
                </button>
              )}
            </div>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="relative z-[1]">{renderActions(`确认完成 · 入账 ¥${reward}`)}</div>
      </div>
    );
  };

  const visualStyle = getSkinVisualKey(activeStyle);
  const useCompactCard =
    isWorldLabTheme(activeStyle) ||
    visualStyle === 'amethyst';
  const body = visualStyle === 'celestial' ? renderCelestialLayout() : renderClassicLayout();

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

  return (
    <section className={`flex-1 flex flex-col justify-center py-1.5 ${spirit ? 'pt-1' : ''}`}>
      <StarlightBurstCanvas active={haloBurst} spirit={spirit} />
      <div className="hud-float-stage relative">
        <TaskCardSpirit
          spirit={spirit}
          mood={spiritMood}
          dispatchKey={`${task.id}-${state.directiveSeq}`}
          isPreview={isSpiritPreview}
          celebrating={haloBurst}
          onTap={onSpiritTap}
        />
        {useCompactCard ? (
          <div
            key={`${task.id}-${state.directiveSeq}-${activeStyle}`}
            className="animate-dispatch-pop"
          >
            {renderWorldLabCard()}
          </div>
        ) : (
          <div
            key={`${task.id}-${state.directiveSeq}-${activeStyle}`}
            className="hud-frame-wrap hud-frame-strong hud-floating-panel animate-dispatch-pop"
          >
            {mythicSparkles}
            {body}
          </div>
        )}
      </div>
      <div className="hud-float-shadow" aria-hidden="true" />
    </section>
  );
}
