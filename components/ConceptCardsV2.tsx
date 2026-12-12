'use client';

import { taskTimeWindowsLabel } from '@/lib/host-data';
import type { ConceptCardProps } from '@/components/ConceptCards';
import { IconBolt, IconRefresh } from '@/components/Icons';

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ConceptCardV2(p: ConceptCardProps) {
  const {
    style,
    state,
    task,
    reward,
    totalSec,
    secondsLeft,
    running,
    progressRatio,
    timerBtnLabel,
    rerollCount,
    rerollMax,
    rerollExhausted,
    nextRerollCost,
    onTimerToggle,
    onTimerReset,
    onComplete,
    onReroll
  } = p;

  const seq = String(state.directiveSeq).padStart(3, '0');
  const winLabel = taskTimeWindowsLabel(task);
  const rerollShort = rerollExhausted
    ? '已用完'
    : nextRerollCost === 0
      ? `换(${rerollCount}/${rerollMax})`
      : `换¥${nextRerollCost}`;

  // =========================================================================
  // 11. 复古掌机（gv11）：实体掌机外壳 + 凹陷液晶屏 + 实体十字键 + A/B 圆形键
  // =========================================================================
  if (style === 'gv11') {
    return (
      <div className="gv11-console">
        <div className="gv11-bezel">
          <div className="flex items-center justify-between text-[10px] font-hud text-text-muted mb-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${running ? 'bg-positive animate-pulse' : 'bg-primary'}`} />
              <span>HOST-BOY</span>
            </span>
            <span className="tabular-hud">LV.{state.streak} · #{seq}</span>
          </div>

          <div className="gv11-screen p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-hud tabular-hud">
              <span className="text-glow font-bold">+¥{reward}</span>
              <span className="text-text-muted truncate max-w-[160px]">{winLabel}</span>
            </div>
            <h2 className="text-lg font-bold leading-snug text-text-main line-clamp-2">
              {task.title}
            </h2>
            <p className="text-[11px] text-text-sub leading-snug line-clamp-2">{task.desc}</p>
            {task.minutes > 0 && (
              <div className="pt-1 flex items-center justify-between font-hud tabular-hud border-t border-line/60">
                <span className="text-[10px] text-text-muted">{running ? 'RUNNING' : 'READY'}</span>
                <span className="text-xl font-bold text-glow">{fmt(secondsLeft)}</span>
              </div>
            )}
          </div>
        </div>

        {/* 实体按键区：左十字方向键 + 右 A/B 圆键 */}
        <div className="flex items-center justify-between px-2 pt-3 pb-1">
          <div className="gv11-dpad" aria-hidden="true">
            <span className="gv11-dpad-h" />
            <span className="gv11-dpad-v" />
            <span className="gv11-dpad-c" />
          </div>

          <div className="flex items-center gap-3 -rotate-12">
            <div className="flex flex-col items-center gap-1 mt-4">
              <button
                type="button"
                onClick={onReroll}
                disabled={rerollExhausted}
                className="gv11-ab-btn gv11-btn-b"
              >
                B
              </button>
              <span className="text-[9px] font-hud text-text-muted">{rerollShort}</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={onComplete}
                className="gv11-ab-btn gv11-btn-a"
              >
                A
              </button>
              <span className="text-[9px] font-hud text-glow font-bold">完成</span>
            </div>
          </div>
        </div>

        {/* 底部斜置 START / SELECT 橡胶键 */}
        <div className="flex items-center justify-center gap-4 pt-1">
          {task.minutes > 0 && (
            <button type="button" onClick={onTimerToggle} className="gv11-pill-btn">
              {running ? 'PAUSE' : 'START'}
            </button>
          )}
          {task.minutes > 0 && (secondsLeft < totalSec || running) && (
            <button type="button" onClick={onTimerReset} className="gv11-pill-btn">
              RESET
            </button>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 12. 积木组件墙（gv12）：彻底拆散大卡片！6 块独立 Bento 模块拼图
  // =========================================================================
  if (style === 'gv12') {
    return (
      <div className="grid grid-cols-12 gap-2">
        {/* 左上主任务块 */}
        <div className="col-span-8 gv12-tile p-3.5 flex flex-col justify-between min-h-[126px]">
          <div className="text-[10px] font-hud tracking-widest text-glow">#{seq} · {winLabel}</div>
          <div className="space-y-1 mt-1">
            <h2 className="text-lg font-bold leading-snug text-text-main line-clamp-2">{task.title}</h2>
            <p className="text-[11px] text-text-sub leading-snug line-clamp-2">{task.desc}</p>
          </div>
        </div>

        {/* 右上赏金方块 */}
        <div className="col-span-4 gv12-tile gv12-tile-accent p-3 flex flex-col justify-between text-right">
          <span className="text-[10px] font-hud tracking-wider opacity-80">BOUNTY</span>
          <div className="font-hud tabular-hud">
            <div className="text-xl font-black leading-none">¥{reward}</div>
            <div className="text-[10px] opacity-80 mt-1">连胜 {state.streak}</div>
          </div>
        </div>

        {/* 中间左：计时块 */}
        <div className="col-span-7 gv12-tile p-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-hud text-text-muted">
              {task.minutes > 0 ? (running ? '计时中' : '倒计时') : '类型'}
            </div>
            <div className="font-hud tabular-hud text-2xl font-bold text-glow leading-none mt-1">
              {task.minutes > 0 ? fmt(secondsLeft) : '即时'}
            </div>
          </div>
          {task.minutes > 0 && (
            <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[34px] px-3 text-xs font-semibold">
              {timerBtnLabel}
            </button>
          )}
        </div>

        {/* 中间右：状态/重置块 */}
        <div className="col-span-5 gv12-tile p-3 flex flex-col justify-between">
          <div className="text-[10px] font-hud text-text-muted">已执行</div>
          <div className="flex items-baseline justify-between font-hud tabular-hud">
            <span className="text-xl font-bold text-text-main">{state.completed}</span>
            {task.minutes > 0 && (secondsLeft < totalSec || running) ? (
              <button type="button" onClick={onTimerReset} className="text-[11px] text-glow underline">
                重置
              </button>
            ) : (
              <span className="text-[10px] text-text-muted">{task.minutes > 0 ? `${task.minutes}m` : '单次'}</span>
            )}
          </div>
        </div>

        {/* 底部左：完成大块 */}
        <button
          type="button"
          onClick={onComplete}
          className="col-span-8 gv12-tile gv12-tile-cta min-h-[52px] px-4 flex items-center justify-center gap-2 text-sm font-bold"
        >
          <IconBolt className="w-4 h-4" />
          <span>完成入账 ¥{reward}</span>
        </button>

        {/* 底部右：换签方块 */}
        <button
          type="button"
          onClick={onReroll}
          disabled={rerollExhausted}
          className={`col-span-4 gv12-tile min-h-[52px] px-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            rerollExhausted ? 'opacity-45 cursor-not-allowed' : 'hover:border-primary text-text-sub hover:text-text-main'
          }`}
        >
          <IconRefresh className="w-3.5 h-3.5" />
          <span>{rerollShort}</span>
        </button>
      </div>
    );
  }

  // =========================================================================
  // 13. 魔法圆阵（gv13）：无任何矩形卡片！巨型旋转几何法阵圆 + 悬浮卫星按钮
  // =========================================================================
  if (style === 'gv13') {
    return (
      <div className="flex flex-col items-center space-y-3">
        <div className="gv13-circle">
          <svg className="gv13-ring-svg" viewBox="0 0 300 300" fill="none" aria-hidden="true">
            <circle cx="150" cy="150" r="144" stroke="var(--primary)" strokeWidth="1" strokeDasharray="4 6" opacity="0.55" />
            <circle cx="150" cy="150" r="134" stroke="var(--primary-bright)" strokeWidth="0.8" opacity="0.35" />
            <polygon points="150,14 268,218 32,218" stroke="var(--primary)" strokeWidth="0.7" opacity="0.28" />
            <polygon points="150,286 268,82 32,82" stroke="var(--primary)" strokeWidth="0.7" opacity="0.28" />
          </svg>

          <div className="relative z-10 flex flex-col items-center text-center px-8 space-y-1.5">
            <span className="text-[10px] font-hud tracking-[0.24em] text-glow">
              ARCANE #{seq} · +¥{reward}
            </span>
            <h2 className="text-xl font-bold leading-snug text-text-main line-clamp-2">
              {task.title}
            </h2>
            <p className="text-[11px] text-text-sub leading-snug line-clamp-2 max-w-[200px]">
              {task.desc}
            </p>
            {task.minutes > 0 && (
              <div className="pt-1 flex items-center gap-2">
                <span className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
                <button type="button" onClick={onTimerToggle} className="px-2.5 py-0.5 rounded-full border border-primary/50 text-[11px] text-glow">
                  {timerBtnLabel}
                </button>
              </div>
            )}
            <span className="text-[10px] font-hud text-text-muted">{winLabel} · 连胜 {state.streak}</span>
          </div>
        </div>

        {/* 底部弧形卫星控制组 */}
        <div className="flex items-center justify-center gap-2.5 w-full max-w-[320px]">
          <button
            type="button"
            onClick={onReroll}
            disabled={rerollExhausted}
            className="btn-hud-ghost min-h-[40px] px-3.5 rounded-full text-xs flex items-center gap-1 shrink-0"
          >
            <IconRefresh className="w-3.5 h-3.5" />
            <span>{rerollShort}</span>
          </button>
          <button
            type="button"
            onClick={onComplete}
            className="btn-hud-primary flex-1 min-h-[42px] px-5 rounded-full text-sm tracking-wider"
          >
            结印领赏 ¥{reward}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 14. 系统对话流（gv14）：完全不是卡片！微信/短信气泡对话派单交互
  // =========================================================================
  if (style === 'gv14') {
    return (
      <div className="space-y-2.5 px-1">
        <div className="text-center text-[10px] font-hud text-text-muted">
          系统消息 · #{seq} · {winLabel}
        </div>

        {/* 左：系统气泡 1 */}
        <div className="flex items-end gap-2">
          <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-[10px] font-bold text-glow shrink-0">
            系
          </div>
          <div className="gv14-bubble-in max-w-[82%]">
            <div className="text-[10px] text-glow font-semibold mb-0.5">
              宿主系统 · 赏金 +¥{reward}
            </div>
            <div className="text-base font-bold text-text-main leading-snug">{task.title}</div>
            <div className="text-xs text-text-sub mt-1 leading-snug line-clamp-2">{task.desc}</div>
          </div>
        </div>

        {/* 左：计时气泡 */}
        {task.minutes > 0 && (
          <div className="flex items-end gap-2 pl-9">
            <div className="gv14-bubble-in flex items-center gap-3 py-2">
              <span className="font-hud tabular-hud text-xl font-bold text-glow">{fmt(secondsLeft)}</span>
              <button type="button" onClick={onTimerToggle} className="px-2.5 py-1 rounded-full bg-primary/15 text-glow text-[11px] font-semibold">
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button type="button" onClick={onTimerReset} className="text-[11px] text-text-muted">
                  重置
                </button>
              )}
            </div>
          </div>
        )}

        {/* 右：宿主快捷回复气泡（点击即操作！） */}
        <div className="flex flex-col items-end gap-1.5 pt-1">
          <button type="button" onClick={onComplete} className="gv14-bubble-out">
            我做完了，打钱 ¥{reward}
          </button>
          <button
            type="button"
            onClick={onReroll}
            disabled={rerollExhausted}
            className={`gv14-bubble-out-sub ${rerollExhausted ? 'opacity-45 cursor-not-allowed' : ''}`}
          >
            {rerollExhausted ? '今日换签已用完' : `这条先换一下（${rerollShort}）`}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 15. 双绳悬赏木牌（gv15）：顶部双绳吊挂的切角古风悬赏令木匾
  // =========================================================================
  if (style === 'gv15') {
    return (
      <div className="gv15-hang-wrap">
        <div className="gv15-cords" aria-hidden="true">
          <span className="gv15-cord" />
          <span className="gv15-cord" />
        </div>

        <div className="gv15-plaque p-4 space-y-2.5 text-center">
          <div className="flex items-center justify-between text-[10px] font-hud text-text-muted border-b border-line pb-1.5">
            <span>悬赏令 · {seq}</span>
            <span>连胜 {state.streak}</span>
          </div>

          <div className="inline-block px-3 py-0.5 border border-primary/50 text-xs font-hud tabular-hud text-positive font-bold">
            赏 银 ¥{reward}
          </div>

          <h2 className="text-xl font-bold text-text-main tracking-wider leading-snug line-clamp-2">
            {task.title}
          </h2>
          <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>

          {task.minutes > 0 && (
            <div className="flex items-center justify-center gap-3 py-1 font-hud tabular-hud">
              <span className="text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
              <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[32px] px-3 text-xs">
                {timerBtnLabel}
              </button>
            </div>
          )}

          <div className="text-[10px] font-hud text-text-muted">{winLabel}</div>

          <div className="flex items-center gap-2 pt-1">
            <button type="button" onClick={onComplete} className="btn-hud-primary flex-1 py-2.5 text-sm tracking-widest">
              揭榜领赏
            </button>
            <button
              type="button"
              onClick={onReroll}
              disabled={rerollExhausted}
              className="btn-hud-ghost min-h-[42px] px-3 text-xs shrink-0"
            >
              {rerollShort}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 16. 超跑仪表盘（gv16）：180° 半圆弧形速度表 + 圆形点火按钮
  // =========================================================================
  if (style === 'gv16') {
    const arcLen = 251;
    const dashOffset = arcLen * (1 - progressRatio);
    return (
      <div className="gv16-cockpit p-4 space-y-2.5 text-center">
        <div className="relative mx-auto w-[220px] h-[116px] flex flex-col items-center justify-end">
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 220 120" fill="none">
            <path d="M 20 110 A 90 90 0 0 1 200 110" stroke="var(--border-strong)" strokeWidth="10" strokeLinecap="round" />
            <path
              d="M 20 110 A 90 90 0 0 1 200 110"
              stroke="var(--primary)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={arcLen}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.5s ease' }}
            />
          </svg>
          <div className="relative z-10 font-hud tabular-hud pb-1">
            <div className="text-[10px] tracking-[0.2em] text-text-muted">GEAR S{state.streak} · +¥{reward}</div>
            <div className="text-3xl font-black text-glow leading-none mt-0.5">
              {task.minutes > 0 ? fmt(secondsLeft) : 'GO'}
            </div>
          </div>
        </div>

        <div className="space-y-0.5">
          <h2 className="text-lg font-bold text-text-main leading-snug line-clamp-2">{task.title}</h2>
          <p className="text-[11px] text-text-sub line-clamp-1">{task.desc}</p>
        </div>

        {/* 底部驾驶舱中控：左计时拨片 + 中圆形点火完成键 + 右换档 */}
        <div className="flex items-center justify-center gap-4 pt-1">
          {task.minutes > 0 ? (
            <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[38px] px-3.5 rounded-full text-xs font-semibold">
              {timerBtnLabel}
            </button>
          ) : (
            <span className="text-[11px] font-hud text-text-muted">{winLabel}</span>
          )}

          <button type="button" onClick={onComplete} className="gv16-ignition">
            <span className="text-[9px] tracking-widest opacity-80">ENGINE</span>
            <span className="text-xs font-black">完成</span>
          </button>

          <button
            type="button"
            onClick={onReroll}
            disabled={rerollExhausted}
            className="btn-hud-ghost min-h-[38px] px-3.5 rounded-full text-xs"
          >
            {rerollShort}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 17. 图钉便利贴叠（gv17）：双层错位倾斜便签纸 + 顶部金属图钉
  // =========================================================================
  if (style === 'gv17') {
    return (
      <div className="gv17-stack-wrap px-2">
        <div className="gv17-back-note" aria-hidden="true" />
        <div className="gv17-front-note p-4 space-y-2.5 relative">
          <span className="gv17-pin" aria-hidden="true" />

          <div className="flex items-center justify-between text-[11px] font-hud tabular-hud pt-1">
            <span className="text-text-muted">NOTE #{seq}</span>
            <span className="px-2 py-0.5 bg-primary/15 text-positive font-bold rounded">+¥{reward}</span>
          </div>

          <h2 className="text-xl font-bold text-text-main leading-snug line-clamp-2">{task.title}</h2>
          <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>

          <div className="text-[11px] font-hud text-text-muted">
            {winLabel} · 连胜 {state.streak}
          </div>

          {task.minutes > 0 && (
            <div className="flex items-center justify-between border-t border-dashed border-line-strong pt-2">
              <span className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[32px] px-3 text-xs">
                  {timerBtnLabel}
                </button>
                {(secondsLeft < totalSec || running) && (
                  <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[32px] px-2.5 text-xs">
                    重置
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button type="button" onClick={onComplete} className="btn-hud-primary flex-1 py-2.5 text-sm">
              撕掉这张 · +¥{reward}
            </button>
            <button
              type="button"
              onClick={onReroll}
              disabled={rerollExhausted}
              className="btn-hud-ghost min-h-[42px] px-3 text-xs shrink-0"
            >
              {rerollShort}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 18. 声波播放台（gv18）：16 柱动态音频频谱 + 圆形大中控播放台
  // =========================================================================
  if (style === 'gv18') {
    return (
      <div className="p-3 space-y-3.5 text-center">
        {/* 16 柱动态声波 */}
        <div className={`gv18-eq ${running ? 'gv18-eq-fast' : ''}`} aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} style={{ animationDelay: `${(i % 6) * 0.14}s` }} />
          ))}
        </div>

        <div className="space-y-1">
          <div className="text-[11px] font-hud tracking-[0.2em] text-glow">
            NOW PLAYING · +¥{reward}
          </div>
          <h2 className="text-2xl font-bold text-text-main leading-snug line-clamp-2">{task.title}</h2>
          <p className="text-xs text-text-sub line-clamp-2 max-w-[300px] mx-auto">{task.desc}</p>
        </div>

        {/* 音频进度条 */}
        <div className="space-y-1 px-2">
          <div className="h-1.5 w-full rounded-full bg-panel-sub overflow-hidden">
            <div className="h-full bg-primary transition-all duration-500" style={{ width: `${Math.round((1 - progressRatio) * 100)}%` }} />
          </div>
          <div className="flex items-center justify-between text-[11px] font-hud tabular-hud text-text-muted">
            <span>{task.minutes > 0 ? fmt(secondsLeft) : 'INSTANT'}</span>
            <span>{winLabel} · 连胜 {state.streak}</span>
          </div>
        </div>

        {/* 播放台大圆钮控制组 */}
        <div className="flex items-center justify-center gap-5 pt-1">
          <button
            type="button"
            onClick={onReroll}
            disabled={rerollExhausted}
            className="w-11 h-11 rounded-full bg-panel-sub border border-line-strong flex items-center justify-center text-text-sub hover:text-text-main"
            title="换一条"
          >
            <IconRefresh className="w-4 h-4" />
          </button>

          {task.minutes > 0 && (
            <button
              type="button"
              onClick={onTimerToggle}
              className="w-14 h-14 rounded-full bg-panel-bg border-2 border-primary text-glow font-hud text-xs font-bold flex items-center justify-center"
            >
              {running ? '暂停' : '计时'}
            </button>
          )}

          <button
            type="button"
            onClick={onComplete}
            className="w-16 h-16 rounded-full bg-primary text-btn-ink font-bold text-xs flex flex-col items-center justify-center shadow-lg"
          >
            <IconBolt className="w-4 h-4 mb-0.5" />
            <span>入账</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 19. 金属黑卡（gv19）：横向百夫长金属信用卡 + 金色芯片 + 凸印卡号
  // =========================================================================
  if (style === 'gv19') {
    return (
      <div className="space-y-3">
        <div className="gv19-card p-4 flex flex-col justify-between min-h-[212px]">
          <div className="flex items-center justify-between">
            <div className="gv19-chip" aria-hidden="true" />
            <div className="text-right font-hud">
              <div className="text-[10px] tracking-[0.24em] text-glow">HOST CENTURION</div>
              <div className="text-base font-bold text-positive tabular-hud">+¥{reward}</div>
            </div>
          </div>

          <div className="space-y-1 my-2">
            <h2 className="text-xl font-bold text-text-main leading-snug line-clamp-2">{task.title}</h2>
            <p className="text-xs text-text-sub line-clamp-2">{task.desc}</p>
          </div>

          <div className="flex items-end justify-between font-hud tabular-hud pt-2 border-t border-line/60">
            <div>
              <div className="text-[9px] tracking-[0.22em] text-text-muted">CARDHOLDER · STREAK {state.streak}</div>
              <div className="text-sm font-bold tracking-[0.18em] text-glow mt-0.5">
                {seq} · {task.minutes > 0 ? fmt(secondsLeft) : 'INSTANT'} · {winLabel}
              </div>
            </div>
            {task.minutes > 0 && (
              <button type="button" onClick={onTimerToggle} className="px-2.5 py-1 rounded-md border border-primary/50 text-[11px] text-glow font-semibold">
                {timerBtnLabel}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={onComplete} className="btn-hud-primary flex-1 py-2.5 text-sm tracking-widest">
            刷卡入账 · ¥{reward}
          </button>
          <button
            type="button"
            onClick={onReroll}
            disabled={rerollExhausted}
            className="btn-hud-ghost min-h-[42px] px-3.5 text-xs shrink-0"
          >
            {rerollShort}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 20. 无框极简画廊（gv20）：零边框、零底卡！巨幅纯排版直接悬浮在星云上
  // =========================================================================
  return (
    <div className="px-2 py-2 space-y-4 text-center">
      <div className="text-[11px] font-hud tracking-[0.28em] text-text-muted">
        DIRECTIVE {seq} · {winLabel} · STREAK {state.streak}
      </div>

      <div className="font-hud tabular-hud text-[52px] font-extralight tracking-tight text-glow leading-none">
        {task.minutes > 0 ? fmt(secondsLeft) : `+¥${reward}`}
      </div>

      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold text-text-main leading-snug line-clamp-2">{task.title}</h2>
        <p className="text-xs text-text-sub leading-relaxed line-clamp-2 max-w-[300px] mx-auto">
          {task.desc}
        </p>
      </div>

      <div className="h-px w-16 mx-auto bg-primary/40" />

      <div className="flex items-center justify-center gap-2.5">
        {task.minutes > 0 && (
          <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[42px] px-4 rounded-full text-xs font-semibold">
            {timerBtnLabel}
          </button>
        )}
        <button type="button" onClick={onComplete} className="btn-hud-primary min-h-[42px] px-7 rounded-full text-sm tracking-wider">
          完成 · ¥{reward}
        </button>
        <button
          type="button"
          onClick={onReroll}
          disabled={rerollExhausted}
          className="btn-hud-ghost min-h-[42px] px-3.5 rounded-full text-xs"
        >
          {rerollShort}
        </button>
      </div>
    </div>
  );
}
