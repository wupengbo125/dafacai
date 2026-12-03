'use client';

import { useEffect, useRef, useState } from 'react';
import { CONFIG, type HostGoal, type TaskItem } from '@/lib/host-data';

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
            检测到宿主正处于<span className="text-amber-300 font-bold">项目拖延瓶颈期</span>与
            <span className="text-emerald-300 font-bold">体魄低谷</span>。本系统将剔除一切冗余干扰，每次仅下发{' '}
            <b className="text-text-main">1 条核心破局指令</b>，助力宿主加速跨越发财与体能巅峰！
          </p>

          <div className="rounded-xl bg-black/50 border border-white/10 p-3.5 mb-5 text-left space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">主线目标</span>
              <span className="font-hud font-bold text-amber-300">由宿主自定义</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">属性体系</span>
              <span className="font-hud font-bold text-emerald-300">心性 · 学识 · 秩序 · 精力 · 执行</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">指令发放核心铁律</span>
              <span className="font-bold text-glow">单次唯一 · 逐个击破</span>
            </div>
          </div>

          <button type="button" onClick={onEnter} className="btn-hud-primary w-full py-3.5 text-sm tracking-wider">
            立即接入宿主终端
          </button>
        </div>
      </div>
    </div>
  );
}

export function CompleteModal({
  task,
  completedCount,
  leveledUp,
  onConfirmNext
}: {
  task: TaskItem | null;
  completedCount: number;
  leveledUp: boolean;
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

          <h3 className="text-2xl font-black text-glow mb-1.5">【叮！任务完成！】</h3>
          <p className="text-xs text-text-muted mb-4 line-clamp-2">{task.title}</p>

          <div className="rounded-xl bg-black/55 border border-white/10 p-4 mb-5 space-y-2.5 text-sm">
            {task.cat === 'life' && (
              <div className="flex items-center justify-between">
                <span className="text-text-muted">生活秩序提升</span>
                <b className="font-hud tabular-hud text-glow">+{task.days}%</b>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-text-muted">阶位经验获取</span>
              <b className="font-hud tabular-hud text-text-sub">+{task.exp} EXP</b>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">累计破局次数</span>
              <b className="font-hud tabular-hud text-text-sub">{completedCount} 次</b>
            </div>
            {leveledUp && (
              <div className="pt-2 border-t border-white/10 text-center text-xs font-black text-glow">
                阶位晋升！获得 {CONFIG.pointsPerLevel} 点五维自由属性点
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onConfirmNext}
            className="btn-hud-primary w-full py-3.5 text-sm tracking-wider"
          >
            接收下一条系统指令
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  open,
  goal,
  onClose,
  onSaveGoal,
  onExportData,
  onImportFile,
  onResetAll
}: {
  open: boolean;
  goal: HostGoal;
  onClose: () => void;
  onSaveGoal: (goal: HostGoal) => void;
  onExportData: () => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
}) {
  const [title, setTitle] = useState(goal.title);
  const [value, setValue] = useState(String(goal.value ?? 0));
  const [target, setTarget] = useState(String(goal.target ?? 0));
  const [unit, setUnit] = useState(goal.unit);
  const [step, setStep] = useState(String(goal.step ?? 1));
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(goal.title || '');
      setValue(String(goal.value ?? 0));
      setTarget(String(goal.target ?? 0));
      setUnit(goal.unit || '');
      setStep(String(goal.step ?? 1));
    }
  }, [open, goal]);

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
            <div className="text-xs font-bold text-glow">主线目标</div>
            <input
              type="text"
              maxLength={12}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如 发财 / 体魄 / 心性"
              className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="当前值"
                className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
              />
              <input
                type="number"
                min={0}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="目标值"
                className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={4}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="单位，如 点 / 次"
                className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs text-text-main focus:outline-none focus:border-primary"
              />
              <input
                type="number"
                min={1}
                value={step}
                onChange={(e) => setStep(e.target.value)}
                placeholder="每次增加"
                className="w-full bg-black/65 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-hud tabular-hud text-text-main focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onSaveGoal({
                title: title.trim(),
                unit: unit.trim(),
                value: Math.max(0, parseInt(value, 10) || 0),
                target: Math.max(0, parseInt(target, 10) || 0),
                step: Math.max(1, parseInt(step, 10) || 1)
              })
            }
            className="btn-hud-primary w-full mt-3 py-2.5 text-xs font-black"
          >
            保存目标设置
          </button>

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
            重置所有进度与默认任务库
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] pointer-events-none w-[92%] max-w-[390px] flex flex-col items-center gap-2">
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
