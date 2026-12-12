'use client';

import { useEffect, useRef, useState } from 'react';
import {
  calcStreakMultiplier,
  calcTaskRewardWithStreak,
  rerollCost,
  type HostState,
  type SpiritKey,
  type StyleTheme,
  type TaskItem,
  type TimerState
} from '@/lib/host-data';
import { IconBolt, IconClock, IconRefresh } from '@/components/Icons';
import { StarlightBurstCanvas, SpiritAvatar, TaskCardSpirit, type CompanionMood } from '@/components/SpiritCompanion';
import { ConceptCard, isConceptTheme } from '@/components/ConceptCards';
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
  const [haloSpiritPop, setHaloSpiritPop] = useState(false);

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

  const renderActions = (ctaText: string) => (
    <div className="pt-0.5 space-y-1.5">
      <button
        type="button"
        disabled={haloBurst}
        onClick={handleCelebratedComplete}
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
          宿主：{state.name || '宿主'} {task.repeatMode === 'multi' ? '· 一日多次' : ''}
        </div>
        <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
          {task.title}
        </h2>
        <p className="text-sm text-text-sub leading-snug line-clamp-2">{task.desc}</p>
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
  const renderCelestialLayout = () => {
    const r = 46;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ * (1 - progressRatio);
    return (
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

        <div className="space-y-2 pt-1">
          <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
            {task.title}
          </h2>
          <p className="text-sm text-text-sub leading-relaxed max-w-[320px] mx-auto line-clamp-2">
            {task.desc}
          </p>
        </div>

        {/* 空间视觉焦点：环形计时器 或 悬浮赏金圆章 */}
        {task.minutes > 0 ? (
          <div className="flex flex-col items-center gap-3 py-1">
            <div className="relative w-[104px] h-[104px] flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 108 108">
                <circle cx="54" cy="54" r={r} stroke="var(--border-subtle)" strokeWidth="5" fill="none" />
                <circle
                  cx="54"
                  cy="54"
                  r={r}
                  stroke="var(--primary)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`font-hud tabular-hud text-2xl font-bold leading-none ${secondsLeft === 0 ? 'text-positive' : 'text-glow'}`}>
                  {formatSeconds(secondsLeft)}
                </span>
                <span className="text-[11px] text-positive font-hud tabular-hud mt-1.5 font-semibold">
                  +¥{reward}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button type="button" onClick={handleTimerToggle} className="btn-hud-ghost min-h-[36px] px-4 py-1 text-xs font-semibold">
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button type="button" onClick={() => onTimerChange(null)} className="btn-hud-ghost min-h-[36px] px-3.5 py-1 text-xs">
                  重置
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-panel-sub/80 border border-line mx-auto font-hud tabular-hud">
            <span className="text-xs text-text-muted">即时赏金</span>
            <span className="text-xl font-bold text-positive">+¥{reward}</span>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 flex-wrap text-[11px] text-text-muted font-hud tabular-hud">
          {task.minutes > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-panel-sub/70 border border-line">
              {task.minutes} 分钟 · ¥{task.ratePerMin}/分
            </span>
          )}
          {task.repeatMode === 'multi' && (
            <span className="px-2.5 py-1 rounded-full bg-primary/12 text-glow">一日多次</span>
          )}
        </div>

        {renderActions(`完成并入账 ¥${reward}`)}
      </div>
    );
  };

  // 3) 灰紫星谕（amethyst）：莫兰迪灰紫对称神谕卡 + 菱形星轨分隔线
  const renderAmethystLayout = () => (
    <div className="hud-frame-body p-4 space-y-3 relative text-center">
      <div className="holo-scanner" aria-hidden="true" />
      <span className="hud-corner hud-corner-tl" aria-hidden="true" />
      <span className="hud-corner hud-corner-tr" aria-hidden="true" />
      <span className="hud-corner hud-corner-bl" aria-hidden="true" />
      <span className="hud-corner hud-corner-br" aria-hidden="true" />

      <div className="flex items-center justify-center gap-3 text-[11px] text-glow font-hud tracking-[0.2em]">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-primary/40" />
        <span>星谕 · 第 {seqPadded} 签</span>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-primary/40" />
      </div>

      <div className="space-y-2 py-2">
        <h2 className="text-xl font-bold leading-snug tracking-wide text-text-main">
          {task.title}
        </h2>
        <p className="text-sm text-text-sub leading-relaxed max-w-[320px] mx-auto">
          {task.desc}
        </p>
      </div>

      <div className="flex items-center justify-center gap-2.5 text-xs font-hud tabular-hud text-text-sub py-2 border-y border-line">
        <span>{task.minutes > 0 ? `${task.minutes} 分钟` : '即时确认'}</span>
        <span className="text-primary/60">◆</span>
        <span className="font-bold text-positive">+¥{reward}</span>
      </div>

      {task.minutes > 0 && (
        <div className="rounded-2xl bg-panel-sub/75 border border-line px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left">
          <div>
            <div className="text-[11px] text-text-muted">星轨司时{running ? ' · 运行中' : ''}</div>
            <div className={`font-hud tabular-hud text-2xl font-bold leading-none mt-1 ${secondsLeft === 0 ? 'text-positive' : 'text-glow'}`}>
              {formatSeconds(secondsLeft)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleTimerToggle} className="btn-hud-ghost min-h-[38px] px-3.5 text-xs font-semibold">
              {timerBtnLabel}
            </button>
            {(secondsLeft < totalSec || running) && (
              <button type="button" onClick={() => onTimerChange(null)} className="btn-hud-ghost min-h-[38px] px-3 text-xs">
                重置
              </button>
            )}
          </div>
        </div>
      )}

      <div className="text-[11px] text-text-muted font-hud tabular-hud">
        已历 {state.completed} 签 · 连胜 {streakTag} 次{task.repeatMode === 'multi' ? ' · 一日多次' : ''}
      </div>

      {renderActions(`应谕归账 · ¥${reward}`)}
    </div>
  );

  // 4) 暮砂时计（aurora）：莫兰迪暖砂高级期刊 / 瑞士精密时计排版
  const renderAuroraLayout = () => (
    <div className="hud-frame-body p-4 space-y-3 relative overflow-hidden">
      <div className="holo-scanner" aria-hidden="true" />
      <span className="hud-corner hud-corner-tl" aria-hidden="true" />
      <span className="hud-corner hud-corner-tr" aria-hidden="true" />
      <span className="hud-corner hud-corner-bl" aria-hidden="true" />
      <span className="hud-corner hud-corner-br" aria-hidden="true" />

      {/* 巨型期刊编号水印 */}
      <div
        className="pointer-events-none select-none absolute -top-2 right-4 font-hud text-[78px] font-bold leading-none text-primary/[0.08] tabular-hud"
        aria-hidden="true"
      >
        {seqShort}
      </div>

      <div className="relative space-y-1.5">
        <div className="flex items-center gap-2 text-[11px] font-hud tracking-[0.18em] text-glow">
          <span>CHRONO NO.{seqPadded}</span>
          <span className="h-px w-8 bg-primary/50" />
          <span className="text-text-muted">连胜 {streakTag}</span>
        </div>
        <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main pr-12">
          {task.title}
        </h2>
        <p className="text-sm text-text-sub leading-snug line-clamp-2">{task.desc}</p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-line text-xs font-hud tabular-hud">
        <span className="text-text-muted">
          {task.minutes > 0 ? `${task.minutes} 分钟` : '即时确认'}
          {task.repeatMode === 'multi' ? ' · 多次' : ''}
        </span>
        <span className="text-base font-bold text-positive">+¥{reward}</span>
      </div>

      {task.minutes > 0 && (
        <div className="rounded-xl bg-panel-sub/80 border border-line p-3.5 space-y-2.5">
          <div className="chrono-ticks" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className={`font-hud tabular-hud text-2xl font-bold leading-none ${secondsLeft === 0 ? 'text-positive' : 'text-glow'}`}>
              {formatSeconds(secondsLeft)}
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={handleTimerToggle} className="btn-hud-ghost min-h-[38px] px-3.5 text-xs font-semibold">
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button type="button" onClick={() => onTimerChange(null)} className="btn-hud-ghost min-h-[38px] px-3 text-xs">
                  重置
                </button>
              )}
            </div>
          </div>
          <div className="h-1 w-full rounded-full bg-bg-base/70 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </div>
        </div>
      )}

      {renderActions(`记功入账 · ¥${reward}`)}
    </div>
  );

  // 5) 墨金御令（sovereign）：黑金御令玉玺牌匾 + 右侧印章赏金 + 仪式感双栏
  const renderSovereignLayout = () => (
    <div className="hud-frame-body p-4 space-y-3 relative">
      <div className="holo-scanner" aria-hidden="true" />
      <span className="hud-corner hud-corner-tl" aria-hidden="true" />
      <span className="hud-corner hud-corner-tr" aria-hidden="true" />
      <span className="hud-corner hud-corner-bl" aria-hidden="true" />
      <span className="hud-corner hud-corner-br" aria-hidden="true" />

      <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
        <div>
          <div className="text-[11px] font-bold tracking-[0.22em] text-glow">
            天命御令 · 第 {seqPadded} 诏
          </div>
          <div className="text-[11px] text-text-muted font-hud tabular-hud mt-0.5">
            {state.name || '宿主'}亲启 · 已成 {state.completed} · 连胜 {streakTag}
          </div>
        </div>
        {/* 御赐赏金印章 */}
        <div className="px-3 py-1.5 rounded-lg border border-primary/50 bg-primary/10 text-right shrink-0">
          <div className="text-[10px] tracking-[0.18em] text-glow leading-none">御赏</div>
          <div className="font-hud tabular-hud text-base font-bold text-positive leading-tight mt-0.5">
            ¥{reward}
          </div>
        </div>
      </div>

      {/* 左侧金柱御令正文 */}
      <div className="pl-3.5 border-l-2 border-primary/60 space-y-1.5 py-0.5">
        <h2 className="text-xl font-bold leading-snug tracking-tight text-text-main">
          {task.title}
        </h2>
        <p className="text-sm text-text-sub leading-snug line-clamp-2">{task.desc}</p>
      </div>

      <div className="flex items-center gap-2 flex-wrap text-xs font-hud tabular-hud text-text-muted">
        <span className="px-2.5 py-1 rounded-md bg-panel-sub/80 border border-line text-glow">
          {task.minutes > 0 ? `${task.minutes} 分钟` : '即时确认'}
        </span>
        {task.repeatMode === 'multi' && (
          <span className="px-2.5 py-1 rounded-md bg-primary/12 text-glow">一日多次</span>
        )}
      </div>

      {task.minutes > 0 && (
        <div className="rounded-xl bg-panel-sub/80 border border-primary/30 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div>
            <div className="text-[11px] text-text-muted">刻漏司时{running ? ' · 进行中' : ''}</div>
            <div className={`font-hud tabular-hud text-2xl font-bold leading-none mt-1 ${secondsLeft === 0 ? 'text-positive' : 'text-glow'}`}>
              {formatSeconds(secondsLeft)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleTimerToggle} className="btn-hud-ghost min-h-[40px] px-3.5 text-xs font-semibold">
              {timerBtnLabel}
            </button>
            {(secondsLeft < totalSec || running) && (
              <button type="button" onClick={() => onTimerChange(null)} className="btn-hud-ghost min-h-[40px] px-3 text-xs">
                重置
              </button>
            )}
          </div>
        </div>
      )}

      {renderActions(`奉旨完结 · 入库 ¥${reward}`)}
    </div>
  );

  // 基础免费皮肤：经典简洁 HUD 布局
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

  const handleCelebratedComplete = () => {
    if (haloBurst) return;
    if (spirit || activeStyle === 'lab_halo') {
      setHaloBurst(true);
      window.setTimeout(() => {
        setHaloBurst(false);
        onComplete();
      }, 960);
    } else {
      onComplete();
    }
  };

  const handleHaloSpiritTap = () => {
    setHaloSpiritPop(true);
    window.setTimeout(() => setHaloSpiritPop(false), 520);
    onSpiritTap?.('光翼小灵正在为你加油，专注当下就能入账赏金！');
  };

  const renderHaloGlassStage = () => (
    <div className="halo-stage-wrap w-full flex flex-col items-center">
      {/* 居中半透明通透磨砂玻璃主卡 + 右上角 3D 发光带翅膀小精灵 */}
      <div className="halo-glass-card w-full px-5 pt-5 pb-3.5 relative">
        {/* 3D 发光光翼小灵：平时绕卡上方自由巡飞，点击完成时绽放金光绕卡片飞完整一圈 */}
        <div
          className={`halo-flight-carrier ${haloBurst ? 'halo-flight-victory' : ''}`}
        >
          <button
            type="button"
            onClick={handleHaloSpiritTap}
            aria-label="互动光翼小灵"
            className={`halo-spirit-actor ${haloSpiritPop ? 'halo-spirit-pop' : ''} ${haloBurst ? 'halo-spirit-radiant' : ''}`}
          >
            <span className="halo-aura-ring" aria-hidden="true" />
            <span className="halo-stardust halo-stardust-1" aria-hidden="true" />
            <span className="halo-stardust halo-stardust-2" aria-hidden="true" />
            <span className="halo-stardust halo-stardust-3" aria-hidden="true" />
            <span className="halo-stardust halo-stardust-4" aria-hidden="true" />
            {!spirit || ['fox', 'crane', 'phoenix', 'dragon'].includes(spirit) ? (
              <img
                src={`/spirits/${spirit || 'fox'}.webp`}
                alt="护法神兽"
                className="halo-spirit-img w-full h-full object-contain pointer-events-none select-none"
              />
            ) : (
              <div className="halo-spirit-img w-full h-full flex items-center justify-center pointer-events-none select-none">
                <SpiritAvatar spirit={spirit} mood={haloBurst ? 'happy' : 'idle'} size={78} renderMode="sprite" />
              </div>
            )}
          </button>
        </div>

        {/* 任务标题 */}
        <div className="text-center space-y-1 px-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-sub/90">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            <span>{task.minutes > 0 ? `${task.minutes} 分钟专注` : '即时确认'}</span>
            {task.repeatMode === 'multi' && <span>· 一日多次</span>}
          </div>
          <h2 className="text-[19px] font-bold leading-snug tracking-tight text-text-main line-clamp-2">
            {task.title}
          </h2>
          {task.desc && (
            <p className="text-xs text-text-sub/85 leading-snug line-clamp-1">{task.desc}</p>
          )}
        </div>

        {/* 居中安静大计时器（仅计时任务显示） */}
        {task.minutes > 0 && (
          <div className="mt-2.5 flex flex-col items-center gap-1.5">
            <div
              className={`font-hud tabular-hud text-[30px] font-bold leading-none tracking-tight ${
                secondsLeft === 0 ? 'text-positive' : 'text-text-main'
              }`}
            >
              {formatSeconds(secondsLeft)}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTimerToggle}
                className="halo-mini-pill"
              >
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button
                  type="button"
                  onClick={() => onTimerChange(null)}
                  className="halo-mini-pill"
                >
                  重置
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3D 发光虹彩六边形带翅膀赏金徽章 */}
        <div className="mt-2 flex flex-col items-center justify-center relative">
          <div className={`halo-medallion-wrap ${haloBurst ? 'halo-medallion-burst' : ''}`}>
            <img
              src="/lab-skins/halo-badge.webp"
              alt=""
              className="w-full h-full object-contain pointer-events-none select-none"
            />
            <div className="halo-medallion-value font-hud tabular-hud">
              <span>¥{reward}</span>
              {streakMult > 1 && <em className="halo-medallion-mult">×{streakMult}</em>}
            </div>
          </div>
        </div>
      </div>

      {/* 卡片下方：珠光白胶囊「完成」主按钮（带点击金光爆发） */}
      <div className="w-full px-3 mt-3.5 relative flex flex-col items-center gap-2">
        <button
          type="button"
          disabled={haloBurst}
          onClick={handleCelebratedComplete}
          className="halo-cta-pill w-full max-w-[260px]"
        >
          {haloBurst && <span className="halo-starburst" aria-hidden="true" />}
          <span className="relative z-[1]">完成 · 入账 ¥{reward}</span>
        </button>

        {/* 底部极简暗色磨砂胶囊：连续达标 + 换一条 */}
        <div className="flex items-center justify-center gap-2">
          <span className="halo-streak-capsule font-hud tabular-hud">
            连续达标 {state.streak} 次{streakMult > 1 ? ` · ×${streakMult}` : ''}
          </span>
          <button
            type="button"
            onClick={onReroll}
            disabled={rerollExhausted}
            className={`halo-reroll-capsule ${rerollExhausted ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <IconRefresh className="w-3 h-3" />
            <span>
              {rerollExhausted
                ? '已用完'
                : nextRerollCost === 0
                  ? '换一条'
                  : `换一条 ¥${nextRerollCost}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderWorldLabCard = () => {
    const slug = activeStyle.slice(4);
    const metaMap: Record<string, { badge: string; seal?: string }> = {
      cloud: { badge: '软绵云海 · CLOUD' },
      meadow: { badge: '晴日青草 · MEADOW' },
      canola: { badge: '盛夏油菜花 · CANOLA' },
      cow: { badge: '奶油奶牛 · DAIRY' },
      crystal: { badge: '晶莹剔透 · PRISM' },
      guofeng: { badge: '烟雨国风 · 雅令', seal: '令' },
      dunhuang: { badge: '敦煌飞天 · 藻井令', seal: '煌' },
      kyoto: { badge: '京都苔寺 · 静雨' },
      venice: { badge: '威尼斯琉璃 · MURANO' },
      iceland: { badge: '冰岛钻石黑滩 · POLAR' }
    };
    const meta = metaMap[slug] || { badge: '世界实验室' };

    return (
      <div className={`world-card world-card-${slug} p-4 space-y-3 relative`}>
        {slug === 'crystal' && <div className="world-crystal-sheen" aria-hidden="true" />}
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
              {task.repeatMode === 'multi' && <span>· 一日多次</span>}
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
            <p className="text-[13px] text-text-sub leading-snug line-clamp-2">{task.desc}</p>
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

  const body =
    activeStyle === 'jade'
      ? renderJadeLayout()
      : activeStyle === 'celestial'
        ? renderCelestialLayout()
        : activeStyle === 'amethyst'
          ? renderAmethystLayout()
          : activeStyle === 'aurora'
            ? renderAuroraLayout()
            : activeStyle === 'sovereign'
              ? renderSovereignLayout()
              : renderClassicLayout();

  return (
    <section className={`flex-1 flex flex-col justify-center py-1.5 ${spirit ? 'pt-1' : ''}`}>
      <StarlightBurstCanvas active={haloBurst} spirit={spirit} />
      <div className="hud-float-stage relative">
        {activeStyle !== 'lab_halo' && (
          <TaskCardSpirit
            spirit={spirit}
            mood={spiritMood}
            dispatchKey={`${task.id}-${state.directiveSeq}`}
            isPreview={isSpiritPreview}
            celebrating={haloBurst}
            onTap={onSpiritTap}
          />
        )}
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
        ) : activeStyle === 'lab_halo' ? (
          <div
            key={`${task.id}-${state.directiveSeq}-${activeStyle}`}
            className="animate-dispatch-pop"
          >
            {renderHaloGlassStage()}
          </div>
        ) : isWorldLabTheme(activeStyle) ? (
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
            {body}
          </div>
        )}
      </div>
      <div className="hud-float-shadow" aria-hidden="true" />
    </section>
  );
}
