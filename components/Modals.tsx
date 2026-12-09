'use client';

import { useEffect, useRef, useState } from 'react';
import type { StyleTheme, TaskItem } from '@/lib/host-data';
import { maskToken, type SyncStatus } from '@/lib/cloud-sync';
import { IconClose, IconVolumeOff, IconVolumeOn } from '@/components/Icons';

export interface ToastItem {
  id: number;
  msg: string;
  type: 'ok' | 'warn' | 'info';
}

export function BootModal({ open, onEnter }: { open: boolean; onEnter: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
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

          <div className="rounded-xl bg-black/35 border border-white/[0.08] p-3.5 mb-5 text-left space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">指令来源</span>
              <span className="font-semibold text-glow">宿主亲自录入 · 无限循环</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">核心机制</span>
              <span className="font-semibold text-emerald-300">计时执行 · 有赏有罚</span>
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
  if (!task) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="hud-frame-wrap hud-frame-strong w-full max-w-[390px] animate-modal-pop">
        <div className="hud-frame-body p-6 text-center relative">
          <div className="holo-scanner" aria-hidden="true" />

          <div className="inline-block font-hud text-[11px] tracking-[0.18em] px-3 py-1 rounded-full bg-primary/12 border border-primary/35 text-glow mb-3">
            DIRECTIVE COMPLETED
          </div>

          <h3 className="text-[22px] font-bold text-glow mb-1.5">【叮！指令完成！】</h3>
          <p className="text-sm text-text-muted mb-4 line-clamp-2">{task.title}</p>

          <div className="rounded-xl bg-black/35 border border-white/[0.08] p-4 mb-5 space-y-2.5 text-sm">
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
            className="btn-hud-primary w-full py-3 text-sm tracking-wide"
          >
            接收下一条指令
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
        className="hud-frame-wrap w-full max-w-[340px] animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-frame-body p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold tracking-wider text-glow">记一笔</span>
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
            className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
          />
          <div className="flex items-center gap-2 bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 focus-within:border-primary">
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
              className={`flex-1 min-h-[42px] py-2.5 rounded-xl text-xs font-bold transition-colors ${
                canSubmit
                  ? 'bg-rose-500 text-white hover:bg-rose-400 active:scale-[0.98]'
                  : 'bg-white/5 border border-white/10 text-text-muted cursor-not-allowed'
              }`}
            >
              − 扣钱
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => submit(1)}
              className={`flex-1 min-h-[42px] py-2.5 rounded-xl text-xs font-bold transition-colors ${
                canSubmit
                  ? 'bg-emerald-500 text-white hover:bg-emerald-400 active:scale-[0.98]'
                  : 'bg-white/5 border border-white/10 text-text-muted cursor-not-allowed'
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
            <span className="text-sm font-bold text-glow">系统设置</span>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost w-9 h-9 flex items-center justify-center"
              aria-label="关闭设置"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 rounded-xl bg-black/30 border border-white/[0.08] space-y-2.5">
            <label className="block">
              <span className="text-xs font-semibold text-glow block mb-1.5">宿主称谓</span>
              <input
                type="text"
                maxLength={12}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="宿主"
                className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => onSaveName(name.trim() || '宿主')}
            className="btn-hud-primary w-full mt-3 py-2.5 text-xs"
          >
            保存
          </button>

          <div className="mt-4 pt-3 border-t border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-text-sub">视觉风格</span>
              <div className="flex items-center bg-black/40 border border-white/12 rounded-xl p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onSetStyle('gold')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg transition-colors ${
                    styleTheme === 'gold'
                      ? 'font-bold bg-primary text-[#0a0b0e]'
                      : 'font-medium text-text-sub hover:text-text-main'
                  }`}
                >
                  黑金
                </button>
                <button
                  type="button"
                  onClick={() => onSetStyle('cyber')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg transition-colors ${
                    styleTheme === 'cyber'
                      ? 'font-bold bg-primary text-[#0a0b0e]'
                      : 'font-medium text-text-sub hover:text-text-main'
                  }`}
                >
                  青石
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-text-sub">提示音</span>
              <button
                type="button"
                onClick={onToggleSound}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                  soundEnabled
                    ? 'border-primary/50 bg-primary/12 text-glow'
                    : 'border-white/12 bg-black/40 text-text-muted'
                }`}
              >
                {soundEnabled ? (
                  <>
                    <IconVolumeOn className="w-3.5 h-3.5" />
                    <span>已开启</span>
                  </>
                ) : (
                  <>
                    <IconVolumeOff className="w-3.5 h-3.5" />
                    <span>已静音</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {authToken && (
            <div className="mt-4 pt-3 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-text-sub">云端同步</span>
                <span
                  className={`text-xs font-semibold ${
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
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/35 border border-white/[0.08]">
                <span className="font-hud text-xs text-text-muted truncate">
                  {maskToken(authToken)}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onCopyToken && (
                    <button
                      type="button"
                      onClick={onCopyToken}
                      className="btn-hud-ghost min-h-[34px] px-2.5 py-1 text-xs font-semibold"
                    >
                      复制密钥
                    </button>
                  )}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      className="min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-500/10 border border-rose-400/30 text-rose-300 hover:bg-rose-500/20 transition-colors"
                    >
                      切换账号
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-white/[0.08] grid grid-cols-2 gap-2">
            <button type="button" onClick={onExportData} className="btn-hud-ghost min-h-[40px] py-2 text-xs font-semibold">
              导出备份
            </button>
            <button
              type="button"
              onClick={() => {
                if (!fileRef.current) return;
                fileRef.current.value = '';
                fileRef.current.click();
              }}
              className="btn-hud-ghost min-h-[40px] py-2 text-xs font-semibold"
            >
              导入恢复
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
            className="w-full min-h-[40px] mt-3 py-2 text-xs text-text-muted hover:text-rose-400 transition-colors"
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
        const color = t.type === 'ok' ? '#34d399' : t.type === 'warn' ? '#dfc078' : '#b8c0cc';
        return (
          <div
            key={t.id}
            className="w-full text-center text-[13px] px-4 py-2.5 rounded-xl border backdrop-blur-md animate-modal-pop"
            style={{
              borderColor: `${color}55`,
              background: 'rgba(14, 16, 22, 0.92)',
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
