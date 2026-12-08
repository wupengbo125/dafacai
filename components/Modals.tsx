'use client';

import { useEffect, useRef, useState } from 'react';
import type { StyleTheme, TaskItem } from '@/lib/host-data';
import { maskToken, type SyncStatus } from '@/lib/cloud-sync';

export interface ToastItem {
  id: number;
  msg: string;
  type: 'ok' | 'warn' | 'info';
}

export function BootModal({ open, onEnter }: { open: boolean; onEnter: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-lg">
      <div className="hud-frame-wrap hud-frame-strong w-full max-w-[400px] animate-modal-pop">
        <div className="hud-frame-body p-6 text-center relative overflow-hidden">
          <div className="holo-scanner" aria-hidden="true" />

          <div className="inline-block font-hud text-[11px] tracking-[0.2em] px-3 py-1 rounded-full bg-primary/15 border border-primary/50 text-glow mb-3">
            HOST SYSTEM INITIALIZING
          </div>

          <h2 className="text-2xl font-black text-glow mb-2">【叮！宿主系统已绑定！】</h2>

          <p className="text-[13px] text-text-sub leading-relaxed mb-4">
            本系统只干一件事：干掉拖延。每次只下发{' '}
            <b className="text-text-main">1 条指令</b>，做完赚赏金，没做到就自己记过扣掉。
          </p>

          <div className="rounded-xl bg-black/50 border border-white/10 p-3.5 mb-5 text-left space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">指令来源</span>
              <span className="font-bold text-glow">宿主亲自录入 · 无限循环</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">核心机制</span>
              <span className="font-bold text-emerald-300">计时执行 · 有赏有罚</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">奖赏方式</span>
              <span className="font-bold text-amber-300">赏金兑换现实奖励</span>
            </div>
          </div>

          <button type="button" onClick={onEnter} className="btn-hud-primary w-full py-3.5 text-sm tracking-wider">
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
  if (!task) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="hud-frame-wrap hud-frame-strong w-full max-w-[390px] animate-modal-pop">
        <div className="hud-frame-body p-6 text-center relative overflow-hidden">
          <div className="holo-scanner" aria-hidden="true" />

          <div className="inline-block font-hud text-[11px] tracking-[0.2em] px-3 py-1 rounded-full bg-primary/15 border border-primary/50 text-glow mb-3">
            DIRECTIVE COMPLETED
          </div>

          <h3 className="text-2xl font-black text-glow mb-1.5">【叮！指令完成！】</h3>
          <p className="text-xs text-text-muted mb-4 line-clamp-2">{task.title}</p>

          <div className="rounded-xl bg-black/55 border border-white/10 p-4 mb-5 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">赏金入账</span>
              <b className="font-hud tabular-hud text-glow">+¥{task.coins}</b>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">连续执行</span>
              <b className="font-hud tabular-hud text-text-sub">{streak} 次</b>
            </div>
          </div>

          <button
            type="button"
            onClick={onConfirmNext}
            className="btn-hud-primary w-full py-3.5 text-sm tracking-wider"
          >
            接收下一条指令
          </button>
        </div>
      </div>
    </div>
  );
}

function toInt(raw: string, min: number, max: number, fallback: number): number {
  const n = parseInt(raw, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="hud-frame-wrap w-full max-w-[330px] animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-frame-body p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-black tracking-wider text-glow">记一笔</span>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded text-text-muted hover:text-text-main text-lg leading-none"
              aria-label="关闭"
            >
              ×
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
            className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
          />
          <div className="flex items-center gap-2 bg-black/60 border border-white/15 rounded-lg px-3 py-2.5 focus-within:border-primary">
            <span className="text-primary font-black text-sm shrink-0">¥</span>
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
              className={`flex-1 py-2.5 rounded-lg text-xs font-black transition-colors ${
                canSubmit
                  ? 'bg-rose-500 text-white hover:bg-rose-400 active:scale-95'
                  : 'bg-white/5 border border-white/10 text-text-muted cursor-not-allowed'
              }`}
            >
              − 扣钱
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => submit(1)}
              className={`flex-1 py-2.5 rounded-lg text-xs font-black transition-colors ${
                canSubmit
                  ? 'bg-emerald-500 text-white hover:bg-emerald-400 active:scale-95'
                  : 'bg-white/5 border border-white/10 text-text-muted cursor-not-allowed'
              }`}
            >
              ＋ 加钱
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  open,
  hostName,
  styleTheme,
  soundEnabled,
  authToken,
  syncStatus,
  onClose,
  onSaveName,
  onSetStyle,
  onToggleSound,
  onCopyToken,
  onLogout,
  onExportData,
  onImportFile,
  onResetAll
}: {
  open: boolean;
  hostName: string;
  styleTheme: StyleTheme;
  soundEnabled: boolean;
  authToken?: string | null;
  syncStatus?: SyncStatus;
  onClose: () => void;
  onSaveName: (name: string) => void;
  onSetStyle: (style: StyleTheme) => void;
  onToggleSound: () => void;
  onCopyToken?: () => void;
  onLogout?: () => void;
  onExportData: () => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
}) {
  const [name, setName] = useState(hostName);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) setName(hostName || '宿主');
  }, [open, hostName]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="hud-frame-wrap w-full max-w-[400px] animate-modal-pop">
        <div className="hud-frame-body p-4 max-h-[86vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-black text-glow">系统设置</span>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost w-8 h-8 flex items-center justify-center text-xs"
              aria-label="关闭设置"
            >
              ✕
            </button>
          </div>

          <div className="p-3 rounded-xl bg-black/50 border border-primary/35 space-y-2.5">
            <label className="block">
              <span className="text-xs font-bold text-glow block mb-1.5">宿主称谓</span>
              <input
                type="text"
                maxLength={12}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="宿主"
                className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => onSaveName(name.trim() || '宿主')}
            className="btn-hud-primary w-full mt-3 py-2.5 text-xs font-black"
          >
            保存
          </button>

          <div className="mt-4 pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-text-sub">视觉风格</span>
              <div className="flex items-center bg-black/50 border border-white/15 rounded-lg p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onSetStyle('gold')}
                  className={`px-3 py-1 rounded-md transition-all ${
                    styleTheme === 'gold'
                      ? 'font-black bg-primary text-[#07090e]'
                      : 'font-medium text-text-sub hover:text-text-main'
                  }`}
                >
                  黑金
                </button>
                <button
                  type="button"
                  onClick={() => onSetStyle('cyber')}
                  className={`px-3 py-1 rounded-md transition-all ${
                    styleTheme === 'cyber'
                      ? 'font-black bg-primary text-[#07090e]'
                      : 'font-medium text-text-sub hover:text-text-main'
                  }`}
                >
                  赛博
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-text-sub">提示音</span>
              <button
                type="button"
                onClick={onToggleSound}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  soundEnabled
                    ? 'border-primary bg-primary/15 text-glow'
                    : 'border-white/15 bg-black/50 text-text-muted'
                }`}
              >
                {soundEnabled ? '🔊 已开启' : '🔇 已静音'}
              </button>
            </div>
          </div>

          {authToken && (
            <div className="mt-4 pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-sub">云端同步</span>
                <span
                  className={`text-[11px] font-bold ${
                    syncStatus === 'synced'
                      ? 'text-emerald-300'
                      : syncStatus === 'syncing'
                        ? 'text-glow'
                        : syncStatus === 'offline'
                          ? 'text-amber-300'
                          : 'text-text-muted'
                  }`}
                >
                  {syncStatus === 'synced'
                    ? '已同步'
                    : syncStatus === 'syncing'
                      ? '同步中'
                      : syncStatus === 'offline'
                        ? '离线待同步'
                        : '待同步'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-black/50 border border-white/10">
                <span className="font-hud text-[11px] text-text-muted truncate">
                  {maskToken(authToken)}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onCopyToken && (
                    <button
                      type="button"
                      onClick={onCopyToken}
                      className="btn-hud-ghost px-2.5 py-1 text-[11px] font-bold"
                    >
                      复制密钥
                    </button>
                  )}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20 transition-colors"
                    >
                      切换账号
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-2 gap-2">
            <button type="button" onClick={onExportData} className="btn-hud-ghost py-2 text-xs font-bold">
              ↓ 导出备份
            </button>
            <button
              type="button"
              onClick={() => {
                if (!fileRef.current) return;
                fileRef.current.value = '';
                fileRef.current.click();
              }}
              className="btn-hud-ghost py-2 text-xs font-bold"
            >
              ↑ 导入恢复
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportFile(file);
            }}
          />

          <button
            type="button"
            onClick={onResetAll}
            className="w-full mt-3 py-2 text-xs text-text-muted hover:text-rose-400 transition-colors"
          >
            重置数据
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="fixed bottom-[84px] left-1/2 -translate-x-1/2 z-[60] pointer-events-none w-[92%] max-w-[390px] flex flex-col items-center gap-2">
      {toasts.map((t) => {
        const color = t.type === 'ok' ? '#34d399' : t.type === 'warn' ? '#fbbf24' : '#94a3b8';
        return (
          <div
            key={t.id}
            className="w-full text-center text-xs px-4 py-2 rounded-xl border backdrop-blur-md animate-modal-pop"
            style={{
              borderColor: `${color}77`,
              background: 'rgba(7, 9, 14, 0.88)',
              color
            }}
          >
            {t.msg}
          </div>
        );
      })}
    </div>
  );
}
