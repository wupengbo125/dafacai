'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BASE_ACCENT_OPTIONS,
  MODE_OPTIONS,
  RARITY_META,
  SOUND_OPTIONS,
  SPIRIT_OPTIONS,
  TIERED_SKIN_OPTIONS,
  calcTaskReward,
  formatCompactAmount,
  getNextWealthRank,
  getWealthRank,
  isSoundUnlocked,
  isSpiritUnlocked,
  isThemeUnlocked,
  type RarityTier,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type SoundOption,
  type SpiritOption,
  type TaskItem,
  type ThemeMode,
  type ThemeOption,
  type WealthRank
} from '@/lib/host-data';
import { maskToken, type SyncStatus } from '@/lib/cloud-sync';
import { IconClose, IconLock, IconSparkle, IconVolumeOff, IconVolumeOn } from '@/components/Icons';
import { SpiritAvatar } from '@/components/SpiritCompanion';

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
  onCopyToken?: () => void;
  onCopyApiGuide?: () => void;
  onLogout?: () => void;
  onExportData: () => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
}) {
  const getSkinTab = (key: StyleTheme): 'free' | RarityTier => {
    const found = [...BASE_ACCENT_OPTIONS, ...TIERED_SKIN_OPTIONS].find((o) => o.key === key);
    return found?.rarity ?? 'free';
  };
  const getSpiritTab = (key: SpiritKey | undefined): 'free' | RarityTier => {
    const found = SPIRIT_OPTIONS.find((o) => o.key === (key || 'mycat'));
    return found?.rarity ?? 'free';
  };

  const [name, setName] = useState(hostName);
  const [skinFilter, setSkinFilter] = useState<'free' | RarityTier>(() => getSkinTab(styleTheme));
  const [spiritFilter, setSpiritFilter] = useState<'free' | RarityTier>(() => getSpiritTab(spirit));
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setName(hostName || '宿主');
      setSkinFilter(getSkinTab(styleTheme));
      setSpiritFilter(getSpiritTab(spirit));
    }
  }, [open, hostName, styleTheme, spirit]);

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
                {(() => {
                  const curRank = getWealthRank(coins);
                  const nextRank = getNextWealthRank(coins);
                  const nextGap = nextRank ? Math.max(0, nextRank.minCoins - coins) : 0;
                  const officialSkins = [...BASE_ACCENT_OPTIONS, ...TIERED_SKIN_OPTIONS];
                  const filteredSkins = officialSkins.filter((opt) => {
                    if (skinFilter === 'free') return !opt.rarity;
                    return opt.rarity === skinFilter;
                  });
                  const filterTabs: { key: 'free' | RarityTier; label: string }[] = [
                    { key: 'free', label: '免费' },
                    { key: 'epic', label: '史诗' },
                    { key: 'legendary', label: '传说' },
                    { key: 'mythic', label: '典藏' }
                  ];
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[13px] font-medium text-text-sub">主题皮肤</span>
                        <span className="text-[11px] text-text-muted truncate">
                          当前：<b className="text-glow font-semibold">{curRank.label}</b>
                          {nextRank ? ` · 距${nextRank.label}差 ¥${formatCompactAmount(nextGap)}` : ' · 已登顶'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 mb-2 overflow-x-auto no-scrollbar">
                        {filterTabs.map((tab) => (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setSkinFilter(tab.key)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all shrink-0 border ${
                              skinFilter === tab.key
                                ? 'border-primary bg-primary/15 text-glow'
                                : 'border-line bg-panel-sub/70 text-text-muted hover:text-text-main'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {filteredSkins.map((opt) => {
                          const minCoins = opt.minCoins ?? 0;
                          const unlocked = isThemeUnlocked(opt.key, coins);
                          const active = styleTheme === opt.key;
                          const previewing = previewStyle === opt.key && !active;
                          const gap = Math.max(0, minCoins - coins);
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => onSetStyle(opt.key)}
                              className={`p-2 rounded-xl border text-left transition-all relative overflow-hidden ${
                                active
                                  ? 'border-primary bg-primary/15 text-glow'
                                  : previewing
                                    ? 'border-primary/70 bg-primary/10 text-glow'
                                    : unlocked
                                      ? 'border-line-strong bg-panel-sub text-text-main hover:border-primary/60'
                                      : 'border-line bg-panel-sub/60 text-text-muted opacity-85 hover:opacity-100'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5 mb-0.5">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold truncate">
                                  <span
                                    className="w-3 h-3 rounded-full shrink-0 border border-line-strong"
                                    style={{ background: opt.swatchGradient || opt.swatch }}
                                  />
                                  <span className="truncate">{opt.label}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 shrink-0">
                                  {opt.rarity && (
                                    <span className={`rarity-pill rarity-pill-${opt.rarity}`}>
                                      {RARITY_META[opt.rarity].label}
                                    </span>
                                  )}
                                  {minCoins > 0 ? (
                                    unlocked ? (
                                      <IconSparkle className="w-3 h-3 shrink-0 text-glow" />
                                    ) : (
                                      <IconLock className="w-3 h-3 shrink-0 text-text-muted" />
                                    )
                                  ) : null}
                                </span>
                              </div>
                              <div className="text-[11px] font-hud tabular-hud leading-snug text-text-muted truncate">
                                {active
                                  ? minCoins > 0
                                    ? `已启用 · ${opt.tierTag}`
                                    : '已启用'
                                  : previewing
                                    ? `预览中 · 需 ${opt.tierTag}`
                                    : minCoins <= 0
                                      ? '免费主题'
                                      : unlocked
                                        ? `已解锁 · ${opt.tierTag}`
                                        : `${opt.tierTag} · 差 ¥${formatCompactAmount(gap)}`}
                              </div>
                            </button>
                          );
                        })}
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

              <div className="grid grid-cols-3 gap-1.5">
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
                          ? opt.minCoins <= 0
                            ? '已启用 · 免费'
                            : `已启用 · ${opt.desc}`
                          : unlocked
                            ? opt.minCoins <= 0
                              ? `免费 · ${opt.desc}`
                              : `${opt.desc}`
                            : `${opt.tierTag} · 差¥${formatCompactAmount(gap)}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-text-sub">伴行灵兽</span>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { key: 'free', label: '免费' },
                    { key: 'epic', label: '史诗' },
                    { key: 'legendary', label: '传说' },
                    { key: 'mythic', label: '典藏' }
                  ] as { key: 'free' | RarityTier; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSpiritFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all shrink-0 border ${
                      spiritFilter === tab.key
                        ? 'border-primary bg-primary/15 text-glow'
                        : 'border-line bg-panel-sub/70 text-text-muted hover:text-text-main'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SPIRIT_OPTIONS.filter((opt) =>
                  spiritFilter === 'free' ? !opt.rarity : opt.rarity === spiritFilter
                ).map((opt) => {
                  const unlocked = isSpiritUnlocked(opt.key, coins);
                  const active = (spirit || 'mycat') === opt.key;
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
                      <div className="w-8 h-8 rounded-lg bg-panel-bg border border-line flex items-center justify-center shrink-0 overflow-hidden">
                        <SpiritAvatar spirit={opt.key} size={30} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{opt.label}</span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            {opt.rarity && (
                              <span className={`rarity-pill rarity-pill-${opt.rarity}`}>
                                {RARITY_META[opt.rarity].label}
                              </span>
                            )}
                            {unlocked ? (
                              <IconSparkle className="w-3 h-3 shrink-0 text-glow" />
                            ) : (
                              <IconLock className="w-3 h-3 shrink-0 text-text-muted" />
                            )}
                          </span>
                        </div>
                        <div className="text-[11px] font-hud tabular-hud text-text-muted truncate">
                          {active
                            ? opt.motion === 'fly'
                              ? '空中巡飞中'
                              : '卡面奔跑中'
                            : previewing
                              ? `预览中 · ${opt.tierTag}`
                              : unlocked
                                ? opt.minCoins > 0
                                  ? `已解锁 · ${opt.tierTag}`
                                  : opt.tierTag
                                : `${opt.tierTag} · 差 ¥${formatCompactAmount(gap)}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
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


export interface UnlockRewardPayload {
  rankUp: WealthRank | null;
  skins: ThemeOption[];
  spirits: SpiritOption[];
  sounds: SoundOption[];
}

export function UnlockRewardModal({
  payload,
  currentStyle,
  currentSpirit,
  currentSound,
  onUseStyle,
  onUseSpirit,
  onUseSound,
  onOpenSettings,
  onClose
}: {
  payload: UnlockRewardPayload | null;
  currentStyle: StyleTheme;
  currentSpirit: SpiritKey | null;
  currentSound: SoundTheme;
  onUseStyle: (style: StyleTheme) => void;
  onUseSpirit: (spirit: SpiritKey) => void;
  onUseSound: (sound: SoundTheme) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}) {
  if (!payload) return null;
  const { rankUp, skins, spirits, sounds } = payload;
  const hasRewards = skins.length > 0 || spirits.length > 0 || sounds.length > 0;
  const activeSpirit = currentSpirit || 'mycat';

  const heading = rankUp
    ? hasRewards
      ? `晋升「${rankUp.label}」· 解锁新装扮`
      : `恭喜晋升「${rankUp.label}」`
    : skins.length > 0 && spirits.length === 0 && sounds.length === 0
      ? '解锁新主题皮肤'
      : spirits.length > 0 && skins.length === 0 && sounds.length === 0
        ? '解锁新伴行灵兽'
        : '解锁新奖励';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md">
      <div className="hud-frame-wrap w-full max-w-[380px] animate-modal-pop">
        <div className="hud-frame-body max-h-[84dvh] flex flex-col overflow-hidden">
          <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-line bg-panel-bg/95">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-glow">
              <IconSparkle className="w-4 h-4 shrink-0" />
              <span>{heading}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-ghost w-8 h-8 flex items-center justify-center"
              aria-label="关闭解锁提示"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
            {rankUp && (
              <div className="p-3 rounded-xl border border-primary/40 bg-primary/10 text-center space-y-1">
                <div className="text-[11px] font-semibold text-text-muted">身价达成 {rankUp.tierTag}</div>
                <div className="text-base font-bold text-glow">{rankUp.label}</div>
              </div>
            )}

            {skins.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-text-sub">新解锁主题皮肤</div>
                {skins.map((opt) => {
                  const used = currentStyle === opt.key;
                  return (
                    <div
                      key={opt.key}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-line-strong bg-panel-sub"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-full shrink-0 border border-line-strong"
                          style={{ background: opt.swatchGradient || opt.swatch }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-text-main truncate">{opt.label}</span>
                            {opt.rarity && (
                              <span className={`rarity-pill rarity-pill-${opt.rarity}`}>
                                {RARITY_META[opt.rarity].label}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-text-muted">身价满 {opt.tierTag} 解锁</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseStyle(opt.key)}
                        disabled={used}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          used
                            ? 'bg-primary/15 text-glow border border-primary/40'
                            : 'btn-hud-primary'
                        }`}
                      >
                        {used ? '已换上' : '立即换上'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {spirits.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-text-sub">新解锁伴行灵兽</div>
                {spirits.map((opt) => {
                  const used = activeSpirit === opt.key;
                  return (
                    <div
                      key={opt.key}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-line-strong bg-panel-sub"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-panel-bg border border-line flex items-center justify-center shrink-0 overflow-hidden">
                          <SpiritAvatar spirit={opt.key} size={32} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-text-main truncate">{opt.label}</span>
                            {opt.rarity && (
                              <span className={`rarity-pill rarity-pill-${opt.rarity}`}>
                                {RARITY_META[opt.rarity].label}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-text-muted">身价满 {opt.tierTag} 解锁</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseSpirit(opt.key)}
                        disabled={used}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          used
                            ? 'bg-primary/15 text-glow border border-primary/40'
                            : 'btn-hud-primary'
                        }`}
                      >
                        {used ? '已换上' : '立即换上'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {sounds.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-text-sub">新解锁提示音</div>
                {sounds.map((opt) => {
                  const used = currentSound === opt.key;
                  return (
                    <div
                      key={opt.key}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-line-strong bg-panel-sub"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-text-main truncate">{opt.label}</div>
                        <div className="text-[11px] text-text-muted truncate">{opt.desc} · {opt.tierTag}解锁</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseSound(opt.key)}
                        disabled={used}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          used
                            ? 'bg-primary/15 text-glow border border-primary/40'
                            : 'btn-hud-primary'
                        }`}
                      >
                        {used ? '已启用' : '立即启用'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-[11px] text-text-muted text-center leading-relaxed pt-1">
              随时可在右上角「设置」的 免费 / 史诗 / 传说 / 典藏 标签里切换更多皮肤与灵兽
            </p>
          </div>

          <div className="shrink-0 p-3 border-t border-line flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="btn-hud-ghost flex-1 py-2 text-xs font-semibold"
            >
              去设置看看
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-hud-primary flex-1 py-2 text-xs font-bold"
            >
              知道了
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
