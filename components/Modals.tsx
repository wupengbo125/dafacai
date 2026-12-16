'use client';

import { useEffect, useState } from 'react';
import { calcTaskReward, type TaskItem } from '@/lib/host-data';
import { IconClose } from '@/components/Icons';
import { useModalEffects } from '@/components/useModalEffects';

export interface ToastItem {
  id: number;
  msg: string;
  type: 'ok' | 'warn' | 'info';
}

export function BootModal({ open, onEnter }: { open: boolean; onEnter: () => void }) {
  useModalEffects(open);
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="宿主系统初始化"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md"
    >
      <div className="hud-frame-wrap hud-frame-strong w-full max-w-[400px] animate-modal-pop">
        <div className="hud-frame-body p-6 text-center relative">
          <div className="holo-scanner" aria-hidden="true" />

          <div className="inline-block font-hud text-[11px] tracking-[0.18em] px-3 py-1 rounded-full bg-primary/12 border border-primary/35 text-glow mb-3">
            HOST SYSTEM INITIALIZING
          </div>

          <h2 className="text-[22px] font-bold text-glow mb-2">【叮！宿主系统已绑定！】</h2>

          <p className="text-[13px] text-text-sub leading-relaxed mb-4">
            本系统只干一件事：干掉拖延。每次只下发{' '}
            <b className="text-text-main">1 条指令</b>，做完赚赏金，没做到就自己记过扣掉。
          </p>

          <div className="rounded-xl bg-panel-sub border border-line p-3.5 mb-5 text-left space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">指令来源</span>
              <span className="font-semibold text-glow">宿主亲自录入 · 无限循环</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">核心机制</span>
              <span className="font-semibold text-positive">计时执行 · 有赏有罚</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">奖赏方式</span>
              <span className="font-semibold text-glow">赏金兑换现实奖励</span>
            </div>
          </div>

          <button type="button" onClick={onEnter} className="btn-hud-primary w-full py-3 text-sm tracking-wide">
            立即接入指令终端
          </button>
        </div>
      </div>
    </div>
  );
}

export function CompleteModal({
  task,
  streak,
  onConfirmNext
}: {
  task: TaskItem | null;
  streak: number;
  onConfirmNext: () => void;
}) {
  useModalEffects(Boolean(task));
  if (!task) return null;
  const baseReward = calcTaskReward(task.ratePerMin, task.minutes);
  const reward = Number.isFinite(task.coins) && task.coins > 0 ? task.coins : baseReward;
  const hasStreakBonus = reward > baseReward;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="指令完成"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md"
    >
      <div className="hud-frame-wrap hud-frame-strong w-full max-w-[390px] animate-modal-pop">
        <div className="hud-frame-body p-6 text-center relative">
          <div className="holo-scanner" aria-hidden="true" />

          <div className="inline-block font-hud text-[11px] tracking-[0.18em] px-3 py-1 rounded-full bg-primary/12 border border-primary/35 text-glow mb-3">
            DIRECTIVE COMPLETED
          </div>

          <h3 className="text-[22px] font-bold text-glow mb-1.5">【叮！指令完成！】</h3>
          <p className="text-sm text-text-muted mb-4 line-clamp-2">{task.title}</p>

          <div className="rounded-xl bg-panel-sub border border-line p-4 mb-5 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-muted">赏金入账</span>
              <span className="inline-flex items-baseline gap-1.5 font-hud tabular-hud">
                {task.minutes > 0 && !hasStreakBonus && (
                  <span className="text-xs text-text-muted">
                    ¥{task.ratePerMin}/分 × {task.minutes}分 =
                  </span>
                )}
                {hasStreakBonus && (
                  <span className="text-xs text-text-muted">含连胜加成</span>
                )}
                <b className="text-glow">+¥{reward}</b>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">连续执行</span>
              <b className="font-hud tabular-hud text-text-sub">{streak} 次</b>
            </div>
          </div>

          <button
            type="button"
            onClick={onConfirmNext}
            className="btn-hud-primary w-full py-3 text-sm tracking-wide"
          >
            领取下一个任务
          </button>
        </div>
      </div>
    </div>
  );
}

export function ManualEntryModal({
  open,
  onClose,
  onSubmit
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (title: string, amount: number) => void;
}) {
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState('');
  const [focusKey, setFocusKey] = useState(0);
  useModalEffects(open, onClose);
  useEffect(() => {
    if (open) {
      setTitle('');
      setCost('');
      setFocusKey((k) => k + 1);
    }
  }, [open]);
  if (!open) return null;
  const value = parseInt(cost, 10);
  const canSubmit = value > 0;
  const submit = (sign: 1 | -1) => {
    if (!canSubmit) return;
    onSubmit(title.trim() || (sign > 0 ? '加钱' : '扣钱'), sign * value);
    setTitle('');
    setCost('');
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="记账"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="hud-frame-wrap w-full max-w-[340px] animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-frame-body p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold tracking-wider text-glow">记账</span>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost w-9 h-9 flex items-center justify-center"
              aria-label="关闭"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>
          <input
            key={`t${focusKey}`}
            type="text"
            maxLength={24}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="记了什么"
            autoFocus
            className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
          />
          <div className="flex items-center gap-2 bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 focus-within:border-primary">
            <span className="text-primary font-bold text-sm shrink-0">¥</span>
            <input
              key={`c${focusKey}`}
              type="text"
              inputMode="numeric"
              value={cost}
              onChange={(e) => setCost(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="0"
              className="flex-1 min-w-0 bg-transparent text-sm font-hud tabular-hud text-text-main focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => submit(-1)}
              className={`flex-1 min-h-[42px] py-2.5 rounded-xl text-xs font-bold transition-all ${
                canSubmit
                  ? 'bg-negative text-white hover:opacity-90 active:scale-[0.98]'
                  : 'bg-panel-sub border border-line text-text-muted cursor-not-allowed'
              }`}
            >
              − 扣钱
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => submit(1)}
              className={`flex-1 min-h-[42px] py-2.5 rounded-xl text-xs font-bold transition-all ${
                canSubmit
                  ? 'bg-positive text-white hover:opacity-90 active:scale-[0.98]'
                  : 'bg-panel-sub border border-line text-text-muted cursor-not-allowed'
              }`}
            >
              + 加钱
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[60] pointer-events-none w-[92%] max-w-[390px] h-0"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 128px)' }}
    >
      {toasts.map((t) => {
        const borderColor =
          t.type === 'ok'
            ? 'var(--positive)'
            : t.type === 'warn'
              ? 'var(--primary)'
              : 'var(--border-strong)';
        const color =
          t.type === 'ok'
            ? 'var(--positive)'
            : t.type === 'warn'
              ? 'var(--primary-bright)'
              : 'var(--text-main)';
        return (
          <div key={t.id} className="absolute top-0 inset-x-0 flex justify-center">
            <div
              className="w-fit max-w-full text-center text-[13px] font-medium px-4 py-2 rounded-full border shadow-lg backdrop-blur-md animate-toast-float"
              style={{
                borderColor,
                background: 'var(--toast-bg)',
                color
              }}
            >
              {t.msg}
            </div>
          </div>
        );
      })}
    </div>
  );
}


