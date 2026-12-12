'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BASE_ACCENT_OPTIONS,
  MODE_OPTIONS,
  SOUND_OPTIONS,
  MYTHICAL_SPIRIT_OPTIONS,
  SYSTEM_SPIRIT_OPTIONS,
  TIERED_SKIN_OPTIONS,
  CONCEPT_LAB_OPTIONS,
  WORLD_LAB_OPTIONS,
  calcTaskReward,
  formatCompactAmount,
  getNextWealthRank,
  getWealthRank,
  isSoundUnlocked,
  isSpiritUnlocked,
  isThemeUnlocked,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type TaskItem,
  type ThemeMode
} from '@/lib/host-data';
import { maskToken, type SyncStatus } from '@/lib/cloud-sync';
import { IconClose, IconLock, IconSparkle, IconVolumeOff, IconVolumeOn } from '@/components/Icons';
import { SpiritAvatar, useSpiritRenderMode } from '@/components/SpiritCompanion';

export interface ToastItem {
  id: number;
  msg: string;
  type: 'ok' | 'warn' | 'info';
}

export function BootModal({ open, onEnter }: { open: boolean; onEnter: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md">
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
  if (!task) return null;
  const reward = calcTaskReward(task.ratePerMin, task.minutes);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md">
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
                {task.minutes > 0 && (
                  <span className="text-xs text-text-muted">
                    ¥{task.ratePerMin}/分 × {task.minutes}分 =
                  </span>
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

export function SettingsModal({
  open,
  hostName,
  coins,
  themeMode,
  styleTheme,
  previewStyle,
  soundEnabled,
  soundTheme,
  spirit,
  spiritHidden,
  previewSpirit,
  authToken,
  syncStatus,
  onClose,
  onSaveName,
  onSetThemeMode,
  onSetStyle,
  onToggleSound,
  onSetSoundTheme,
  onSelectSpirit,
  onToggleSpiritHidden,
  onCopyToken,
  onCopyApiGuide,
  onLogout,
  onExportData,
  onImportFile,
  onResetAll
}: {
  open: boolean;
  hostName: string;
  coins: number;
  themeMode: ThemeMode;
  styleTheme: StyleTheme;
  previewStyle?: StyleTheme | null;
  soundEnabled: boolean;
  soundTheme: SoundTheme;
  spirit: SpiritKey | null;
  spiritHidden?: boolean;
  previewSpirit?: SpiritKey | null;
  authToken?: string | null;
  syncStatus?: SyncStatus;
  onClose: () => void;
  onSaveName: (name: string) => void;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSetStyle: (style: StyleTheme) => void;
  onToggleSound: () => void;
  onSetSoundTheme: (theme: SoundTheme) => void;
  onSelectSpirit: (spirit: SpiritKey) => void;
  onToggleSpiritHidden: () => void;
  onCopyToken?: () => void;
  onCopyApiGuide?: () => void;
  onLogout?: () => void;
  onExportData: () => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
}) {
  const [name, setName] = useState(hostName);
  const [spiritMode, setSpiritMode] = useSpiritRenderMode();
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) setName(hostName || '宿主');
  }, [open, hostName]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md">
      <div className="hud-frame-wrap w-full max-w-[400px] animate-modal-pop">
        <div className="hud-frame-body max-h-[86dvh] flex flex-col overflow-hidden">
          <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-line bg-panel-bg/95 backdrop-blur-md z-10">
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
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">

          <div className="p-3 rounded-xl bg-panel-sub border border-line space-y-2.5">
            <label className="block">
              <span className="text-xs font-semibold text-glow block mb-1.5">宿主称谓</span>
              <input
                type="text"
                maxLength={12}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="宿主"
                className="w-full bg-panel-bg border border-line-strong rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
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

          <div className="mt-4 pt-3 border-t border-line space-y-3">
            <div className="space-y-3">
              <div>
                <span className="text-[13px] font-medium text-text-sub block mb-1.5">外观模式</span>
                <div className="grid grid-cols-3 gap-1.5 bg-panel-sub p-1 rounded-xl border border-line">
                  {MODE_OPTIONS.map((opt) => {
                    const active = themeMode === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => onSetThemeMode(opt.key)}
                        className={`min-h-[36px] py-1.5 rounded-lg text-xs transition-colors ${
                          active
                            ? 'bg-primary text-btn-ink font-bold'
                            : 'text-text-sub hover:text-text-main font-medium'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="text-[13px] font-medium text-text-sub block mb-1.5">基础主题色</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {BASE_ACCENT_OPTIONS.map((opt) => {
                    const active = styleTheme === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => onSetStyle(opt.key)}
                        className={`min-h-[36px] px-2 py-1.5 rounded-xl text-xs border transition-colors flex items-center justify-center gap-1.5 ${
                          active
                            ? 'border-primary bg-primary/15 text-glow font-bold'
                            : 'border-line bg-panel-sub text-text-sub hover:text-text-main'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-line-strong"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                {(() => {
                  const curRank = getWealthRank(coins);
                  const nextRank = getNextWealthRank(coins);
                  const nextGap = nextRank ? Math.max(0, nextRank.minCoins - coins) : 0;
                  const swatchBg: Record<string, string> = {
                    jade: 'linear-gradient(135deg, #9ec4b8, #6fa395, #4b7368)',
                    celestial: 'linear-gradient(135deg, #c2d8e8, #7fa6c4, #557691)',
                    amethyst: 'linear-gradient(135deg, #cbc0d9, #9e8fb2, #6f6382)',
                    aurora: 'linear-gradient(135deg, #d8bfb4, #b88e7d, #876354)',
                    sovereign: 'linear-gradient(135deg, #e6d6b0, #c8ad72, #917946)'
                  };
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[13px] font-medium text-text-sub">专属皮肤</span>
                        <span className="text-[11px] text-text-muted truncate">
                          当前：<b className="text-glow font-semibold">{curRank.label}</b>
                          {nextRank ? ` · 距${nextRank.label}差 ¥${formatCompactAmount(nextGap)}` : ' · 已登顶'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {TIERED_SKIN_OPTIONS.map((opt) => {
                          const unlocked = isThemeUnlocked(opt.key, coins);
                          const active = styleTheme === opt.key;
                          const previewing = previewStyle === opt.key && !active;
                          const minCoins = opt.minCoins ?? 0;
                          const gap = Math.max(0, minCoins - coins);
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => onSetStyle(opt.key)}
                              className={`p-2.5 rounded-xl border text-left transition-all relative overflow-hidden ${
                                active
                                  ? 'border-primary bg-primary/15 text-glow'
                                  : previewing
                                    ? 'border-primary/70 bg-primary/10 text-glow'
                                    : unlocked
                                      ? 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                                      : 'border-line bg-panel-sub/60 text-text-muted opacity-85 hover:opacity-100'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5 mb-1">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold truncate">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-line-strong"
                                    style={{ background: swatchBg[opt.key] || opt.swatch }}
                                  />
                                  <span className="truncate">{opt.label}</span>
                                </span>
                                {unlocked ? (
                                  <IconSparkle className="w-3.5 h-3.5 shrink-0 text-glow" />
                                ) : (
                                  <IconLock className="w-3.5 h-3.5 shrink-0 text-text-muted" />
                                )}
                              </div>
                              <div className="text-[11px] font-hud tabular-hud leading-snug text-text-muted truncate">
                                {active
                                  ? `已启用 · ${opt.rankLabel}`
                                  : previewing
                                    ? `预览中 · 需 ${opt.tierTag}`
                                    : unlocked
                                      ? `${opt.rankLabel} · ${opt.tierTag}`
                                      : `${opt.tierTag} · 差 ¥${formatCompactAmount(gap)}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-3 mt-3 border-t border-line">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[13px] font-medium text-text-sub">世界原画实验室（11 种超清画风）</span>
                          <span className="text-[11px] text-text-muted">点即切换</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {WORLD_LAB_OPTIONS.map((opt) => {
                            const active = styleTheme === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => onSetStyle(opt.key)}
                                className={`p-1.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                                  active
                                    ? 'border-primary bg-primary/15 text-glow'
                                    : 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                                }`}
                              >
                                <div className="w-10 h-12 rounded-lg overflow-hidden shrink-0 border border-line-strong bg-bg-base">
                                  {opt.artSrc && (
                                    <img
                                      src={opt.artSrc}
                                      alt={opt.label}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                    />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold truncate">{opt.label}</div>
                                  <div className="text-[10px] text-text-muted truncate mt-0.5">
                                    {active ? '已启用' : '点击体验'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-3 mt-3 border-t border-line">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[13px] font-medium text-text-sub">灰紫概念实验室（20 选 1）</span>
                          <span className="text-[11px] text-text-muted">点即切换</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {CONCEPT_LAB_OPTIONS.map((opt) => {
                            const active = styleTheme === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => onSetStyle(opt.key)}
                                className={`min-h-[38px] px-2.5 py-2 rounded-xl border text-left text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                  active
                                    ? 'border-primary bg-primary/15 text-glow'
                                    : 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ background: '#9E8FB2' }}
                                />
                                <span className="truncate">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-text-sub">提示音</span>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                    soundEnabled
                      ? 'border-primary/50 bg-primary/12 text-glow'
                      : 'border-line-strong bg-panel-sub text-text-muted'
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

              <div className="grid grid-cols-2 gap-1.5">
                {SOUND_OPTIONS.map((opt) => {
                  const unlocked = isSoundUnlocked(opt.key, coins);
                  const active = soundTheme === opt.key;
                  const gap = Math.max(0, opt.minCoins - coins);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSetSoundTheme(opt.key)}
                      className={`p-2 rounded-xl border text-left transition-all ${
                        active
                          ? 'border-primary bg-primary/15 text-glow'
                          : unlocked
                            ? 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                            : 'border-line bg-panel-sub/60 text-text-muted opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-xs font-bold truncate">{opt.label}</span>
                        {unlocked ? (
                          opt.minCoins > 0 ? (
                            <IconSparkle className="w-3 h-3 shrink-0 text-glow" />
                          ) : null
                        ) : (
                          <IconLock className="w-3 h-3 shrink-0 text-text-muted" />
                        )}
                      </div>
                      <div className="text-[11px] font-hud tabular-hud text-text-muted truncate">
                        {active
                          ? `已启用 · ${opt.desc}`
                          : unlocked
                            ? `${opt.desc}`
                            : `点此试听 · 差 ¥${formatCompactAmount(gap)}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-text-sub">伴行灵兽</span>
                <div className="flex items-center gap-1.5">
                  <div className="inline-flex rounded-lg bg-panel-sub border border-line p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setSpiritMode('vector')}
                      className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${
                        spiritMode === 'vector'
                          ? 'bg-primary text-btn-ink'
                          : 'text-text-muted hover:text-text-main'
                      }`}
                    >
                      原版灵动
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpiritMode('hd')}
                      className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${
                        spiritMode === 'hd'
                          ? 'bg-primary text-btn-ink'
                          : 'text-text-muted hover:text-text-main'
                      }`}
                    >
                      高清原画
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpiritMode('sprite')}
                      className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${
                        spiritMode === 'sprite'
                          ? 'bg-primary text-btn-ink'
                          : 'text-text-muted hover:text-text-main'
                      }`}
                    >
                      序列帧跑宠
                    </button>
                  </div>
                  {spirit && (
                  <button
                    type="button"
                    onClick={onToggleSpiritHidden}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      !spiritHidden
                        ? 'border-primary/45 bg-primary/12 text-glow'
                        : 'border-line-strong bg-panel-sub text-text-muted'
                    }`}
                  >
                    {spiritHidden ? '已隐藏' : '巡游中'}
                  </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {MYTHICAL_SPIRIT_OPTIONS.map((opt) => {
                  const unlocked = isSpiritUnlocked(opt.key, coins);
                  const active = spirit === opt.key && !spiritHidden;
                  const previewing = previewSpirit === opt.key && !active;
                  const gap = Math.max(0, opt.minCoins - coins);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSelectSpirit(opt.key)}
                      className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                        active
                          ? 'border-primary bg-primary/15 text-glow'
                          : previewing
                            ? 'border-primary/70 bg-primary/10 text-glow'
                            : unlocked
                              ? 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                              : 'border-line bg-panel-sub/60 text-text-muted opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-panel-bg border border-line flex items-center justify-center shrink-0">
                        <SpiritAvatar spirit={opt.key} size={30} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{opt.label}</span>
                          {unlocked ? (
                            <IconSparkle className="w-3 h-3 shrink-0 text-glow" />
                          ) : (
                            <IconLock className="w-3 h-3 shrink-0 text-text-muted" />
                          )}
                        </div>
                        <div className="text-[11px] font-hud tabular-hud text-text-muted truncate">
                          {active
                            ? opt.motion === 'fly'
                              ? '空中巡飞中'
                              : '卡面奔跑中'
                            : previewing
                              ? `预览中 · ${opt.tierTag}`
                              : unlocked
                                ? `已解锁 · ${opt.tierTag}`
                                : `${opt.tierTag} · 差 ¥${formatCompactAmount(gap)}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-text-sub">宿主系统精灵</span>
                  <span className="text-[11px] text-text-muted">10 选 1 · 免费任选</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {SYSTEM_SPIRIT_OPTIONS.map((opt) => {
                    const active = spirit === opt.key && !spiritHidden;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => onSelectSpirit(opt.key)}
                        className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                          active
                            ? 'border-primary bg-primary/15 text-glow'
                            : 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-panel-bg border border-line flex items-center justify-center shrink-0 overflow-hidden">
                          <SpiritAvatar spirit={opt.key} size={30} renderMode="sprite" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold truncate">{opt.label}</span>
                            <IconSparkle className="w-3 h-3 shrink-0 text-glow" />
                          </div>
                          <div className="text-[11px] font-hud tabular-hud text-text-muted truncate">
                            {active
                              ? opt.motion === 'fly'
                                ? '空中巡飞中'
                                : '卡面奔跑中'
                              : opt.tierTag}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {authToken && (
            <div className="mt-4 pt-3 border-t border-line space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-text-sub">云端同步</span>
                <span
                  className={`text-xs font-semibold ${
                    syncStatus === 'synced'
                      ? 'text-positive'
                      : syncStatus === 'syncing'
                        ? 'text-glow'
                        : syncStatus === 'offline'
                          ? 'text-glow'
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
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-panel-sub border border-line">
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
                      className="min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-lg bg-negative-soft border border-negative-line text-negative hover:opacity-85 transition-opacity"
                    >
                      切换账号
                    </button>
                  )}
                </div>
              </div>
              {onCopyApiGuide && (
                <button
                  type="button"
                  onClick={onCopyApiGuide}
                  className="btn-hud-ghost w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold"
                >
                  复制 AI 接入模板
                </button>
              )}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-line grid grid-cols-2 gap-2">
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
            className="w-full min-h-[40px] mt-3 py-2 text-xs text-text-muted hover:text-negative transition-colors"
          >
            重置数据
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="fixed bottom-[84px] left-1/2 -translate-x-1/2 z-[60] pointer-events-none w-[92%] max-w-[390px] flex flex-col items-center gap-2">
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
          <div
            key={t.id}
            className="w-full text-center text-[13px] px-4 py-2.5 rounded-xl border shadow-lg animate-modal-pop"
            style={{
              borderColor,
              background: 'var(--toast-bg)',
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
