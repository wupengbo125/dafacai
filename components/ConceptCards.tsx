'use client';

import {
  taskTimeWindowsLabel,
  type HostState,
  type StyleTheme,
  type TaskItem
} from '@/lib/host-data';
import { IconBolt, IconRefresh } from '@/components/Icons';
import { ConceptCardV2 } from '@/components/ConceptCardsV2';

export interface ConceptCardProps {
  style: StyleTheme;
  state: HostState;
  task: TaskItem;
  reward: number;
  totalSec: number;
  secondsLeft: number;
  running: boolean;
  progressRatio: number;
  timerBtnLabel: string;
  rerollCount: number;
  rerollMax: number;
  rerollExhausted: boolean;
  nextRerollCost: number;
  onTimerToggle: () => void;
  onTimerReset: () => void;
  onComplete: () => void;
  onReroll: () => void;
}

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function toRoman(num: number): string {
  const n = Math.max(1, num % 40 || 1);
  const pairs: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I']
  ];
  let rem = n;
  let out = '';
  for (const [v, sym] of pairs) {
    while (rem >= v) {
      out += sym;
      rem -= v;
    }
  }
  return out;
}

export function isConceptTheme(style: StyleTheme): boolean {
  return style.startsWith('gv');
}

export function ConceptCard(p: ConceptCardProps) {
  if (Number(p.style.slice(2)) >= 11) {
    return <ConceptCardV2 {...p} />;
  }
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
  const rerollLabel = rerollExhausted
    ? `今日换签已用完（${rerollMax}/${rerollMax}）`
    : nextRerollCost === 0
      ? `换一条 · 免费（${rerollCount}/${rerollMax}）`
      : `换一条 · ¥${nextRerollCost}（${rerollCount}/${rerollMax}）`;

  const renderReroll = (extraClass = '') => (
    <button
      type="button"
      onClick={onReroll}
      disabled={rerollExhausted}
      className={`w-full min-h-[32px] px-3 py-1 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
        rerollExhausted
          ? 'text-text-muted/60 cursor-not-allowed'
          : 'text-text-muted hover:text-text-main hover:bg-panel-sub/70'
      } ${extraClass}`}
    >
      <IconRefresh className="w-3.5 h-3.5" />
      <span>{rerollLabel}</span>
    </button>
  );

  // =========================================================================
  // 01. 卷轴谕旨（gv01）：上下木轴滚杆 + 竖排朱印 + 宣绢卷面
  // =========================================================================
  if (style === 'gv01') {
    return (
      <div className="gv01-scroll">
        <div className="gv01-rod gv01-rod-top" aria-hidden="true">
          <span className="gv01-cap" />
          <span className="gv01-bar" />
          <span className="gv01-cap" />
        </div>

        <div className="gv01-paper p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="gv01-seal shrink-0">御令</div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] tracking-[0.22em] text-glow font-semibold">
                  第 {seq} 卷 · {state.name || '宿主'}亲启
                </div>
                <h2 className="text-xl font-bold leading-snug text-text-main tracking-wide">
                  {task.title}
                </h2>
              </div>
            </div>
            <div className="text-right shrink-0 font-hud tabular-hud">
              <div className="text-[10px] text-text-muted tracking-widest">润笔赏金</div>
              <div className="text-lg font-bold text-positive">+¥{reward}</div>
            </div>
          </div>

          <p className="text-xs text-text-sub leading-snug line-clamp-2 border-y border-line py-2">
            {task.desc}
          </p>

          <div className="flex items-center justify-between text-xs text-text-muted font-hud tabular-hud">
            <span>时辰：{winLabel}</span>
            <span>
              {task.minutes > 0 ? `${task.minutes} 分钟` : '即时'} · 连胜 {state.streak}
            </span>
          </div>

          {task.minutes > 0 && (
            <div className="rounded-lg bg-panel-sub/70 border border-line px-3.5 py-2 flex items-center justify-between gap-2">
              <div className={`font-hud tabular-hud text-2xl font-bold leading-none ${secondsLeft === 0 ? 'text-positive' : 'text-glow'}`}>
                {fmt(secondsLeft)}
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[36px] px-3 text-xs font-semibold">
                  {timerBtnLabel}
                </button>
                {(secondsLeft < totalSec || running) && (
                  <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[36px] px-2.5 text-xs">
                    重置
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-[0.14em]">
              盖印完卷 · 入账 ¥{reward}
            </button>
            {renderReroll()}
          </div>
        </div>

        <div className="gv01-rod gv01-rod-bottom" aria-hidden="true">
          <span className="gv01-cap" />
          <span className="gv01-bar" />
          <span className="gv01-cap" />
        </div>
      </div>
    );
  }

  // =========================================================================
  // 02. 黑胶唱片机（gv02）：旋转黑胶碟片 + 唱臂摆动 + 唱片封套曲目
  // =========================================================================
  if (style === 'gv02') {
    return (
      <div className="gv02-sleeve-wrap">
        <div className="gv02-disc-stage">
          <div className={`gv02-disc ${running ? 'gv02-disc-spin' : ''}`}>
            <div className="gv02-disc-label">
              <span className="text-[9px] tracking-widest opacity-80">SIDE A</span>
              <span className="font-hud tabular-hud text-xs font-bold text-positive">+¥{reward}</span>
            </div>
          </div>
          <div className={`gv02-tonearm ${running ? 'gv02-tonearm-on' : ''}`} aria-hidden="true" />
        </div>

        <div className="hud-frame-wrap hud-frame-strong hud-floating-panel p-4 space-y-2.5 relative">
          <div className="flex items-center justify-between text-[11px] font-hud tabular-hud text-text-muted border-b border-line pb-2">
            <span className="tracking-[0.18em] text-glow">TRACK {seq} · HI-FI</span>
            <span>STREAK {state.streak} · {winLabel}</span>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold leading-snug text-text-main">{task.title}</h2>
            <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>
          </div>

          {task.minutes > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="h-1.5 w-full rounded-full bg-panel-sub overflow-hidden">
                <div className="h-full bg-primary transition-all duration-500" style={{ width: `${Math.round((1 - progressRatio) * 100)}%` }} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[36px] px-4 rounded-full text-xs font-semibold">
                    {running ? '暂停播放' : '落针计时'}
                  </button>
                  {(secondsLeft < totalSec || running) && (
                    <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[36px] px-3 rounded-full text-xs">
                      重播
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm flex items-center justify-center gap-2">
              <IconBolt className="w-4 h-4" />
              <span>曲终结算 · 入账 ¥{reward}</span>
            </button>
            {renderReroll()}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 03. 机密档案袋（gv03）：顶部文件夹标签耳 + 倾斜机密印章 + 打字机简报
  // =========================================================================
  if (style === 'gv03') {
    return (
      <div className="gv03-dossier">
        <div className="gv03-tab font-hud tabular-hud">
          CASE FILE #{seq}
        </div>
        <div className="hud-frame-wrap hud-frame-strong hud-floating-panel rounded-tl-none p-4 space-y-2.5 relative overflow-hidden">
          <div className="gv03-stamp" aria-hidden="true">绝密 · 宿主</div>

          <div className="space-y-1 border-b border-dashed border-line-strong pb-3 pr-20">
            <div className="text-[11px] font-hud tracking-[0.16em] text-text-muted">
              CLASSIFICATION: LEVEL-{Math.max(1, state.streak + 1)}
            </div>
            <h2 className="text-xl font-bold leading-snug text-text-main font-hud">
              {task.title}
            </h2>
          </div>

          <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>

          <div className="grid grid-cols-3 gap-2 text-center font-hud tabular-hud">
            <div className="rounded-lg bg-panel-sub/80 border border-line py-2 px-1.5">
              <div className="text-[10px] text-text-muted">悬赏</div>
              <div className="text-sm font-bold text-positive mt-0.5">+¥{reward}</div>
            </div>
            <div className="rounded-lg bg-panel-sub/80 border border-line py-2 px-1.5">
              <div className="text-[10px] text-text-muted">时长</div>
              <div className="text-sm font-bold text-glow mt-0.5">{task.minutes > 0 ? `${task.minutes}m` : '即时'}</div>
            </div>
            <div className="rounded-lg bg-panel-sub/80 border border-line py-2 px-1.5">
              <div className="text-[10px] text-text-muted">连胜</div>
              <div className="text-sm font-bold text-text-main mt-0.5">{state.streak}</div>
            </div>
          </div>

          <div className="text-[11px] font-hud tabular-hud text-text-muted">
            有效时段：{winLabel}{task.repeatMode === 'multi' ? ' · 可多次结案' : ''}
          </div>

          {task.minutes > 0 && (
            <div className="border-t border-dashed border-line-strong pt-3 flex items-center justify-between gap-2">
              <span className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[36px] px-3 text-xs font-semibold">
                  {timerBtnLabel}
                </button>
                {(secondsLeft < totalSec || running) && (
                  <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[36px] px-2.5 text-xs">
                    重置
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="border-t border-dashed border-line-strong pt-3 space-y-1.5">
            <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm font-hud tracking-wider">
              归档结案 · 拨款 ¥{reward}
            </button>
            {renderReroll()}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 04. 复古终端机（gv04）：CRT 窗口栏 + 命令行输出 + ASCII 进度条 + 光标
  // =========================================================================
  if (style === 'gv04') {
    const filled = Math.round(progressRatio * 14);
    const bar = `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, 14 - filled))}`;
    return (
      <div className="gv04-crt hud-frame-wrap hud-frame-strong hud-floating-panel overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2 bg-panel-sub border-b border-line font-hud text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-primary/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-primary/40" />
            <span className="w-2.5 h-2.5 rounded-full bg-primary/20" />
            <span className="ml-2 text-text-muted">host@sys:~/directive</span>
          </div>
          <span className="text-glow tabular-hud">PID:{seq}</span>
        </div>

        <div className="p-4 space-y-2.5 font-hud relative">
          <div className="text-xs text-text-muted leading-relaxed">
            <span className="text-glow">$</span> dispatch --streak={state.streak} --bounty=
            <span className="text-positive font-bold">¥{reward}</span>
          </div>

          <div className="rounded-lg bg-bg-base/55 border border-line p-3.5 space-y-1.5">
            <h2 className="text-xl font-bold text-text-main leading-snug">
              &gt; {task.title}
              <span className="gv04-cursor">_</span>
            </h2>
            <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>
            <div className="text-[11px] text-text-muted pt-1 tabular-hud">
              [WINDOW: {winLabel}] [DUR: {task.minutes > 0 ? `${task.minutes}m` : 'INSTANT'}]
            </div>
          </div>

          {task.minutes > 0 && (
            <div className="space-y-2 text-xs tabular-hud">
              <div className="flex items-center justify-between">
                <span className="text-glow tracking-widest">[{bar}]</span>
                <span className="text-lg font-bold text-glow">{fmt(secondsLeft)}</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={onTimerToggle} className="btn-hud-ghost flex-1 min-h-[36px] text-xs font-semibold">
                  [ {timerBtnLabel} ]
                </button>
                {(secondsLeft < totalSec || running) && (
                  <button type="button" onClick={onTimerReset} className="btn-hud-ghost px-3 min-h-[36px] text-xs">
                    [ 重置 ]
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm font-hud tracking-wider">
              [ ENTER ] 完成并入账 ¥{reward}
            </button>
            {renderReroll('font-hud')}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 05. 塔罗神谕牌（gv05）：高挑拱门双边框 + 罗马数字 + 星月对称构图
  // =========================================================================
  if (style === 'gv05') {
    return (
      <div className="gv05-tarot hud-frame-wrap hud-frame-strong hud-floating-panel p-3">
        <div className="gv05-arch p-4 space-y-2.5 text-center">
          <div className="text-xs font-hud tracking-[0.35em] text-glow">
            {toRoman(state.directiveSeq)}
          </div>

          <div className="flex items-center justify-center gap-2 text-primary/70 text-xs">
            <span className="h-px w-10 bg-primary/40" />
            <span>☾ ✦ ☽</span>
            <span className="h-px w-10 bg-primary/40" />
          </div>

          <div className="space-y-2 py-1">
            <h2 className="text-xl font-bold leading-snug text-text-main tracking-wider">
              {task.title}
            </h2>
            <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>
          </div>

          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-primary/35 bg-panel-sub/70 text-xs font-hud tabular-hud">
            <span className="text-positive font-bold">+¥{reward}</span>
            <span className="text-text-muted">·</span>
            <span className="text-text-sub">{winLabel}</span>
          </div>

          {task.minutes > 0 && (
            <div className="space-y-2 pt-1">
              <div className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</div>
              <div className="flex items-center justify-center gap-2">
                <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[36px] px-4 rounded-full text-xs font-semibold">
                  {timerBtnLabel}
                </button>
                {(secondsLeft < totalSec || running) && (
                  <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[36px] px-3 rounded-full text-xs">
                    重置
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="text-[11px] font-hud text-text-muted tracking-widest">
            ARCANA · 连胜 {state.streak}
          </div>

          <div className="space-y-1.5 pt-1">
            <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-[0.16em]">
              揭示赏金 · ¥{reward}
            </button>
            {renderReroll()}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 06. 尊享登机牌（gv06）：航线头 + 真实左右缺口虚线撕票 + 条形码存根
  // =========================================================================
  if (style === 'gv06') {
    return (
      <div className="gv06-ticket hud-frame-wrap hud-frame-strong hud-floating-panel overflow-visible">
        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between font-hud">
            <div>
              <div className="text-[10px] tracking-[0.18em] text-text-muted">HOST AIRLINES</div>
              <div className="text-lg font-bold text-text-main tracking-wider">NOW</div>
            </div>
            <div className="flex-1 flex items-center gap-2 px-3 text-glow">
              <span className="h-px flex-1 border-t border-dashed border-primary/50" />
              <span className="text-xs font-bold">→</span>
              <span className="h-px flex-1 border-t border-dashed border-primary/50" />
            </div>
            <div className="text-right">
              <div className="text-[10px] tracking-[0.18em] text-text-muted">BOUNTY</div>
              <div className="text-lg font-bold text-positive tabular-hud">+¥{reward}</div>
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-bold leading-snug text-text-main">{task.title}</h2>
            <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-xs font-hud tabular-hud">
            <div>
              <div className="text-[10px] text-text-muted">BOARDING</div>
              <div className="font-semibold text-text-main truncate mt-0.5">{winLabel}</div>
            </div>
            <div>
              <div className="text-[10px] text-text-muted">FLIGHT</div>
              <div className="font-semibold text-glow mt-0.5">{task.minutes > 0 ? `${task.minutes} MIN` : 'DIRECT'}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-text-muted">STREAK</div>
              <div className="font-semibold text-text-main mt-0.5">NO.{state.streak}</div>
            </div>
          </div>
        </div>

        {/* 票券撕口分隔线 */}
        <div className="gv06-tear" aria-hidden="true">
          <span className="gv06-notch gv06-notch-l" />
          <span className="gv06-dash" />
          <span className="gv06-notch gv06-notch-r" />
        </div>

        <div className="p-4 pt-2 space-y-2">
          {task.minutes > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[36px] px-3 text-xs font-semibold">
                  {timerBtnLabel}
                </button>
                {(secondsLeft < totalSec || running) && (
                  <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[36px] px-2.5 text-xs">
                    重置
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="gv06-barcode" aria-hidden="true" />

          <div className="space-y-1.5">
            <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-wider">
              登机核销 · 入账 ¥{reward}
            </button>
            {renderReroll()}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 07. 宿主日报（gv07）：报纸头版刊头 + 双横线 + 巨幅头版大字 + 双栏印排
  // =========================================================================
  if (style === 'gv07') {
    return (
      <div className="hud-frame-wrap hud-frame-strong hud-floating-panel p-4 space-y-2.5">
        <div className="text-center border-b-2 border-double border-line-strong pb-2.5">
          <div className="text-[10px] font-hud tracking-[0.26em] text-text-muted">THE HOST GAZETTE</div>
          <div className="text-xl font-bold tracking-[0.3em] text-glow mt-0.5">宿 主 日 报</div>
          <div className="flex items-center justify-between text-[10px] font-hud tabular-hud text-text-muted mt-1.5 pt-1 border-t border-line">
            <span>第 {seq} 期</span>
            <span>特刊 · {winLabel}</span>
            <span>连胜 {state.streak}</span>
          </div>
        </div>

        <div className="space-y-2 py-1">
          <div className="text-[11px] font-bold tracking-widest text-glow">【今日头版指令】</div>
          <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-text-main">
            {task.title}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-3 border-y border-line py-3 items-center">
          <p className="col-span-2 text-xs text-text-sub leading-snug line-clamp-2 pr-2 border-r border-line">
            {task.desc}
          </p>
          <div className="text-center font-hud tabular-hud">
            <div className="text-[10px] text-text-muted">头版稿酬</div>
            <div className="text-xl font-bold text-positive mt-0.5">¥{reward}</div>
            <div className="text-[10px] text-text-muted mt-0.5">
              {task.minutes > 0 ? `${task.minutes} 分钟` : '即时'}
            </div>
          </div>
        </div>

        {task.minutes > 0 && (
          <div className="flex items-center justify-between gap-2 bg-panel-sub/70 rounded-lg px-3.5 py-2.5 border border-line">
            <span className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[34px] px-3 text-xs font-semibold">
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[34px] px-2.5 text-xs">
                  重置
                </button>
              )}
            </div>
          </div>
        )}

        <div className="space-y-1.5 pt-0.5">
          <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-widest">
            签发完稿 · 领稿酬 ¥{reward}
          </button>
          {renderReroll()}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 08. 瑞士机械表盘（gv08）：60 刻度巨型表盘中心 + 双子表盘 + 表冠按钮
  // =========================================================================
  if (style === 'gv08') {
    const r = 62;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ * (1 - progressRatio);
    return (
      <div className="hud-frame-wrap hud-frame-strong hud-floating-panel p-4 space-y-2.5 text-center">
        <div className="flex justify-center">
          <div className="relative w-[122px] h-[122px] flex items-center justify-center">
            <svg className="w-full h-full" viewBox="0 0 160 160">
              <circle cx="80" cy="80" r="74" stroke="var(--border-strong)" strokeWidth="2" fill="var(--panel-sub-bg)" />
              <circle cx="80" cy="80" r="68" stroke="var(--primary)" strokeWidth="1" strokeDasharray="1.5 5.6" opacity="0.55" fill="none" />
              <circle
                cx="80"
                cy="80"
                r={r}
                stroke="var(--primary)"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
                transform="rotate(-90 80 80)"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 0.5s ease' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center font-hud tabular-hud">
              <span className="text-[9px] tracking-[0.22em] text-text-muted">CHRONO #{seq}</span>
              <span className="text-2xl font-bold text-glow mt-0.5">
                {task.minutes > 0 ? fmt(secondsLeft) : `+¥${reward}`}
              </span>
              <div className="flex items-center gap-3 mt-1.5 text-[10px]">
                <span className="text-positive font-bold">¥{reward}</span>
                <span className="text-text-muted">连胜 {state.streak}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-bold text-text-main leading-snug">{task.title}</h2>
          <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>
          <div className="text-[11px] font-hud tabular-hud text-text-muted pt-0.5">{winLabel}</div>
        </div>

        {task.minutes > 0 && (
          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[38px] px-5 rounded-full text-xs font-semibold">
              {timerBtnLabel}
            </button>
            {(secondsLeft < totalSec || running) && (
              <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[38px] px-4 rounded-full text-xs">
                归零
              </button>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <button type="button" onClick={onComplete} className="btn-hud-primary w-full py-2.5 px-4 text-sm tracking-wider rounded-full">
            停表入账 · ¥{reward}
          </button>
          {renderReroll()}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 09. 极简海报（gv09）：新粗野主义瑞士网格 + 硬阴影 + 巨型反白赏金块
  // =========================================================================
  if (style === 'gv09') {
    return (
      <div className="gv09-poster p-4 space-y-2.5">
        <div className="flex items-stretch justify-between gap-2 border-b-2 border-primary pb-3">
          <div className="font-hud">
            <div className="text-[10px] tracking-[0.22em] text-text-muted">DIRECTIVE / {seq}</div>
            <div className="text-xs font-bold text-glow mt-1">
              {winLabel} · 连胜 {state.streak}
            </div>
          </div>
          <div className="bg-primary text-btn-ink px-3 py-1.5 flex flex-col justify-center text-right font-hud tabular-hud shrink-0">
            <span className="text-[9px] font-bold tracking-widest opacity-80">REWARD</span>
            <span className="text-lg font-extrabold leading-none">+¥{reward}</span>
          </div>
        </div>

        <div className="space-y-2 py-1">
          <h2 className="text-[23px] font-black leading-[1.18] tracking-tight text-text-main">
            {task.title}
          </h2>
          <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>
        </div>

        {task.minutes > 0 && (
          <div className="border-2 border-line-strong p-3 flex items-center justify-between gap-2 bg-panel-sub">
            <span className="font-hud tabular-hud text-2xl font-black text-glow">{fmt(secondsLeft)}</span>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={onTimerToggle} className="border-2 border-primary px-3 py-1.5 text-xs font-bold text-glow hover:bg-primary hover:text-btn-ink transition-colors">
                {timerBtnLabel}
              </button>
              {(secondsLeft < totalSec || running) && (
                <button type="button" onClick={onTimerReset} className="border-2 border-line-strong px-2.5 py-1.5 text-xs font-bold text-text-sub">
                  重置
                </button>
              )}
            </div>
          </div>
        )}

        <div className="space-y-1.5 pt-1">
          <button type="button" onClick={onComplete} className="gv09-cta w-full py-2.5 px-4 text-sm font-black tracking-widest">
            DONE · +¥{reward}
          </button>
          {renderReroll()}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 10. 棱镜玉简（gv10）：八角切面棱镜主体 + 中轴光脊 + 悬浮双翼数据胶囊
  // =========================================================================
  return (
    <div className="gv10-prism p-4 space-y-2.5 relative text-center">
      <div className="gv10-spine" aria-hidden="true" />

      <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-hud tabular-hud">
        <span className="px-2.5 py-1 rounded-full bg-panel-sub/80 border border-primary/35 text-glow">
          玉简 #{seq}
        </span>
        <span className="px-2.5 py-1 rounded-full bg-panel-sub/80 border border-primary/35 text-positive font-bold">
          +¥{reward}
        </span>
      </div>

      <div className="relative z-10 space-y-2 py-2">
        <h2 className="text-xl font-bold leading-snug text-text-main tracking-wide">
          {task.title}
        </h2>
        <p className="text-xs text-text-sub leading-snug line-clamp-2">{task.desc}</p>
      </div>

      <div className="relative z-10 flex items-center justify-center gap-2 flex-wrap text-[11px] font-hud tabular-hud text-text-muted">
        <span className="px-2.5 py-1 rounded-lg bg-panel-sub/70 border border-line">{winLabel}</span>
        <span className="px-2.5 py-1 rounded-lg bg-panel-sub/70 border border-line">
          {task.minutes > 0 ? `${task.minutes} 分钟` : '即时'}
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-panel-sub/70 border border-line">连胜 {state.streak}</span>
      </div>

      {task.minutes > 0 && (
        <div className="relative z-10 rounded-xl bg-panel-sub/75 border border-primary/30 px-3.5 py-2 flex items-center justify-between gap-2">
          <span className="font-hud tabular-hud text-2xl font-bold text-glow">{fmt(secondsLeft)}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={onTimerToggle} className="btn-hud-ghost min-h-[36px] px-3.5 text-xs font-semibold">
              {timerBtnLabel}
            </button>
            {(secondsLeft < totalSec || running) && (
              <button type="button" onClick={onTimerReset} className="btn-hud-ghost min-h-[36px] px-2.5 text-xs">
                重置
              </button>
            )}
          </div>
        </div>
      )}

      <div className="relative z-10 space-y-1.5 pt-1">
        <button type="button" onClick={onComplete} className="gv10-cta w-full py-2.5 px-4 text-sm font-bold tracking-widest">
          收简入账 · ¥{reward}
        </button>
        {renderReroll()}
      </div>
    </div>
  );
}
