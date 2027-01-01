'use client';

import { useEffect, useRef, useState } from 'react';
import { calcTaskReward, type TaskItem } from '@/lib/host-domain';
import { BottomSheet } from '@/components/BottomSheet';

export interface ToastItem {
  id: number;
  msg: string;
  type: 'ok' | 'warn' | 'info';
  action?: { label: string; onClick: () => void };
}

export function BootModal({ open, onEnter }: { open: boolean; onEnter: () => void }) {
  if (!open) return null;
  return (
    <BottomSheet title="宿主系统初始化" zIndex={75} onClose={onEnter}>
      <div className="text-center relative pb-2">
        <h2 className="text-[20px] font-bold text-text-main mb-2">宿主系统已就位</h2>

        <p className="text-[13px] text-text-sub leading-relaxed mb-4">
          每次只下发 <b className="text-text-main">1 条指令</b>，完成得赏金，违纪扣赏金。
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
    </BottomSheet>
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
  if (!task) return null;
  const baseReward = calcTaskReward(task.ratePerMin, task.minutes);
  const reward = Number.isFinite(task.coins) && task.coins > 0 ? task.coins : baseReward;
  const hasStreakBonus = reward > baseReward;
  return (
    <BottomSheet title="系统结算" zIndex={75} onClose={onConfirmNext}>
      <div className="text-center relative pb-2">
        <h3 className="text-[20px] font-bold text-glow mb-1.5">指令完成</h3>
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
    </BottomSheet>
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
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (open) {
      setTitle('');
      setCost('');
      setFocusKey((k) => k + 1);
    }
  }, [open]);
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    const id = window.requestAnimationFrame(() => {
      titleInputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [open, focusKey]);
  if (!open) return null;
  const raw = Number(cost);
  const value = Number.isFinite(raw) ? Math.floor(raw) : 0;
  const canSubmit = value >= 1;
  const submit = (sign: 1 | -1) => {
    if (!canSubmit) return;
    onSubmit(title.trim() || (sign > 0 ? '加钱' : '扣钱'), sign * value);
    setTitle('');
    setCost('');
  };
  return (
    <BottomSheet title="记一笔" subtitle="手动加钱或扣钱，直接记账" zIndex={70} onClose={onClose}>
      <div className="space-y-3 pb-2">
        <input
          key={`t${focusKey}`}
          ref={titleInputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 24))}
          placeholder="记了什么"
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
            className={`flex-1 min-h-[44px] py-2.5 rounded-xl text-xs font-bold transition-all ${
              canSubmit
                ? 'bg-negative text-btn-ink hover:opacity-90 active:scale-[0.98]'
                : 'bg-panel-sub border border-line text-text-muted cursor-not-allowed'
            }`}
          >
            − 扣钱
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => submit(1)}
            className={`flex-1 min-h-[44px] py-2.5 rounded-xl text-xs font-bold transition-all ${
              canSubmit
                ? 'bg-positive text-btn-ink hover:opacity-90 active:scale-[0.98]'
                : 'bg-panel-sub border border-line text-text-muted cursor-not-allowed'
            }`}
          >
            + 加钱
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

export function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  const latest = toasts.length > 0 ? [toasts[toasts.length - 1]] : [];
  if (latest.length === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="fixed left-1/2 -translate-x-1/2 z-[100] pointer-events-none w-[92%] max-w-[390px]"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 64px)' }}
    >
      {latest.map((t) => {
        const borderColor =
          t.type === 'ok'
            ? 'var(--positive)'
            : t.type === 'warn'
              ? 'var(--negative-border)'
              : 'var(--border-strong)';
        const color =
          t.type === 'ok'
            ? 'var(--positive)'
            : t.type === 'warn'
              ? 'var(--negative)'
              : 'var(--text-main)';
        return (
          <div key={t.id} className="flex justify-center">
            <div
              className={`w-fit max-w-full inline-flex items-center gap-2.5 text-center text-[13px] font-medium px-4 py-2 rounded-full border shadow-lg backdrop-blur-md animate-toast-float ${
                t.action ? 'pointer-events-auto' : ''
              }`}
              style={{
                borderColor,
                background: 'var(--toast-bg)',
                color
              }}
            >
              <span>{t.msg}</span>
              {t.action && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    t.action?.onClick();
                  }}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary text-btn-ink active:scale-95 transition shrink-0"
                >
                  {t.action.label}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
