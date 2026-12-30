'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { useEffect, useRef, useState } from 'react';
import {
  BASE_ACCENT_OPTIONS,
  MODE_OPTIONS,
  RARITY_META,
  SOUND_OPTIONS,
  SPIRIT_OPTIONS,
  TIERED_SKIN_OPTIONS,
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
  type ThemeMode
} from '@/lib/host-data';
import { maskToken, type SyncStatus } from '@/lib/cloud-sync';
import { BottomSheet } from '@/components/BottomSheet';
import { SpiritAvatar } from '@/components/SpiritCompanion';
import { IconLock, IconSparkle } from '@/components/Icons';

export interface SettingsProfile {
  hostName: string;
  coins: number;
  themeMode: ThemeMode;
  styleTheme: StyleTheme;
  previewStyle?: StyleTheme | null;
  soundEnabled: boolean;
  soundTheme: SoundTheme;
  spirit: SpiritKey | null;
  previewSpirit?: SpiritKey | null;
}

export interface SettingsSyncInfo {
  authToken?: string | null;
  syncStatus?: SyncStatus;
  username?: string | null;
}

export interface SettingsActions {
  onClose: () => void;
  onSaveName: (name: string) => void;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSetStyle: (style: StyleTheme) => void;
  onSetSoundTheme: (theme: SoundTheme) => void;
  onSelectSpirit: (spirit: SpiritKey) => void;
  onCopyToken?: () => void;
  onBindCredentials?: (username: string, password: string) => Promise<string | null>;
  onResetApiToken?: () => Promise<string | null>;
  onCopyApiGuide?: () => void;
  onLogout?: () => void;
  onExportData: () => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
}

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || 'dev';

export type SettingsGroup = 'appearance' | 'spirit' | 'sound' | 'name' | 'data';

export function SettingsModal({
  open,
  initialGroup,
  profile,
  sync,
  actions
}: {
  open: boolean;
  initialGroup?: SettingsGroup | null;
  profile: SettingsProfile;
  sync: SettingsSyncInfo;
  actions: SettingsActions;
}) {
  const {
    hostName,
    coins,
    themeMode,
    styleTheme,
    previewStyle,
    soundEnabled,
    soundTheme,
    spirit,
    previewSpirit
  } = profile;
  const { authToken, syncStatus, username } = sync;
  const {
    onClose,
    onSaveName,
    onSetThemeMode,
    onSetStyle,
    onSetSoundTheme,
    onSelectSpirit,
    onCopyToken,
    onBindCredentials,
    onResetApiToken,
    onCopyApiGuide,
    onLogout,
    onExportData,
    onImportFile,
    onResetAll
  } = actions;
  const [name, setName] = useState(hostName);
  const [bindName, setBindName] = useState('');
  const [bindPassword, setBindPassword] = useState('');
  const [bindConfirm, setBindConfirm] = useState('');
  const [bindError, setBindError] = useState('');
  const [bindLoading, setBindLoading] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetError, setResetError] = useState('');
  const [reloadingApp, setReloadingApp] = useState(false);

  const handleForceReload = async () => {
    if (reloadingApp) return;
    setReloadingApp(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // ignore cleanup failures and still reload
    }
    const url = new URL(window.location.href);
    url.searchParams.set('_v', Date.now().toString());
    window.location.replace(url.toString());
  };
  const [openGroup, setOpenGroup] = useState<SettingsGroup | null>(null);
  const [skinRarity, setSkinRarity] = useState<RarityTier>('epic');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const prevOpenRef = useRef(false);
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setName(hostName || '宿主');
      setOpenGroup(initialGroup ?? null);
      const curOpt = TIERED_SKIN_OPTIONS.find((o) => o.key === styleTheme);
      setSkinRarity(curOpt?.rarity || 'epic');
    }
    prevOpenRef.current = open;
  }, [open, hostName, styleTheme, initialGroup]);

  if (!open) return null;

  const officialSkins = [...BASE_ACCENT_OPTIONS, ...TIERED_SKIN_OPTIONS];
  const activeSkinOpt = officialSkins.find((o) => o.key === styleTheme) || officialSkins[0];
  const activeModeOpt = MODE_OPTIONS.find((o) => o.key === themeMode) || MODE_OPTIONS[0];
  const activeSpiritOpt = spirit ? SPIRIT_OPTIONS.find((o) => o.key === spirit) || null : null;
  const activeSoundOpt = SOUND_OPTIONS.find((o) => o.key === soundTheme) || SOUND_OPTIONS[0];
  const curRank = getWealthRank(coins);
  const nextRank = getNextWealthRank(coins);
  const nextGap = nextRank ? Math.max(0, nextRank.minCoins - coins) : 0;

  const chevron = (isOpen: boolean) => (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className={`w-4 h-4 text-text-muted shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
      aria-hidden="true"
    >
      <path d="M5.5 7.5L10 12L14.5 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  return (
    <BottomSheet title="系统设置" subtitle="皮肤灵兽 · 提示音 · 同步备份" fullHeight desktopMaxWidth="md:max-w-[440px]" onClose={onClose}>
      <div className="space-y-3">
              {/* 1. 外观（默认折叠，点击展开全部皮肤） */}
              <div className="qz-counter-card">
                <button
                  type="button"
                  onClick={() => setOpenGroup((cur) => (cur === 'appearance' ? null : 'appearance'))}
                  className="w-full flex items-center justify-between gap-3 px-4 min-h-[54px] text-left hover:bg-panel-sub active:bg-panel-sub transition"
                >
                  <span className="qz-counter-title">界面皮肤</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12.5px] text-text-muted truncate">
                      {activeSkinOpt.label} · {activeModeOpt.label}
                    </span>
                    {chevron(openGroup === 'appearance')}
                  </div>
                </button>

                {openGroup === 'appearance' && (
                  <div className="px-4 pb-4 pt-1 space-y-3.5 border-t border-line">
                    <div className="grid grid-cols-3 gap-1 bg-panel-bg p-1 rounded-full mt-2">
                      {MODE_OPTIONS.map((opt) => {
                        const active = themeMode === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => onSetThemeMode(opt.key)}
                            className={`min-h-[34px] py-1 rounded-full text-xs border ${
                              active
                                ? 'bg-panel-sub text-text-main font-semibold border-line'
                                : 'border-transparent text-text-muted hover:text-text-main font-medium'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-text-muted">
                      <span>主题皮肤</span>
                      <span className="truncate">
                        <b className="text-glow font-semibold">{curRank.label}</b>
                        {nextRank ? ` · 距${nextRank.label}差 ¥${formatCompactAmount(nextGap)}` : ' · 已登顶'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {BASE_ACCENT_OPTIONS.map((opt) => {
                        const active = styleTheme === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => onSetStyle(opt.key)}
                            className={`py-2 px-1.5 rounded-[14px] border flex flex-col items-center justify-center gap-1 transition-all ${
                              active
                                ? 'border-primary bg-primary/15 text-glow font-semibold'
                                : 'border-line bg-panel-bg text-text-main hover:border-primary/60'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-line-strong"
                              style={{ background: opt.swatch }}
                            />
                            <span className="text-[11px] leading-none">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-1 bg-panel-bg p-1 rounded-full">
                      {(['epic', 'legendary', 'mythic'] as RarityTier[]).map((tier) => {
                        const active = skinRarity === tier;
                        return (
                          <button
                            key={tier}
                            type="button"
                            onClick={() => setSkinRarity(tier)}
                            className={`min-h-[30px] py-1 rounded-full text-xs border transition-colors ${
                              active
                                ? 'bg-panel-sub text-text-main font-semibold border-line'
                                : 'border-transparent text-text-muted hover:text-text-main font-medium'
                            }`}
                          >
                            {RARITY_META[tier].label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {TIERED_SKIN_OPTIONS.filter((opt) => opt.rarity === skinRarity).map((opt) => {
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
                            className={`p-3 rounded-[16px] border text-left transition-all ${
                              active
                                ? 'border-primary bg-primary/15 text-glow'
                                : previewing
                                  ? 'border-primary/70 bg-primary/10 text-glow'
                                  : unlocked
                                    ? 'border-line bg-panel-bg text-text-main hover:border-primary/60'
                                    : 'border-line/70 bg-panel-bg/60 text-text-muted opacity-80 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5 mb-0.5">
                              <span className="inline-flex items-center gap-2 text-xs font-semibold truncate">
                                <span
                                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-line-strong"
                                  style={{ background: opt.swatchGradient || opt.swatch }}
                                />
                                <span className="truncate">{opt.label}</span>
                              </span>
                              {minCoins > 0 ? (
                                unlocked ? (
                                  <IconSparkle className="w-3 h-3 shrink-0 text-glow" />
                                ) : (
                                  <IconLock className="w-3 h-3 shrink-0 text-text-muted" />
                                )
                              ) : null}
                            </div>
                            <div className="text-[11px] font-hud tabular-hud text-text-muted truncate pl-[22px]">
                              {active
                                ? '当前使用'
                                : previewing
                                  ? `预览中 · ${opt.tierTag}`
                                  : minCoins <= 0
                                    ? '免费'
                                    : unlocked
                                      ? `已解锁 · ${opt.tierTag}`
                                      : `${opt.tierTag} · 差¥${formatCompactAmount(gap)}`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. 灵宠（默认折叠，点击展开 4 列网格全部灵宠，再点已选灵宠即隐藏） */}
              <div className="qz-counter-card">
                <button
                  type="button"
                  onClick={() => setOpenGroup((cur) => (cur === 'spirit' ? null : 'spirit'))}
                  className="w-full flex items-center justify-between gap-3 px-4 min-h-[54px] text-left hover:bg-panel-sub active:bg-panel-sub transition"
                >
                  <span className="qz-counter-title">伴行灵兽</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12.5px] text-text-muted truncate">
                      {activeSpiritOpt ? activeSpiritOpt.label : '已隐藏'}
                    </span>
                    {chevron(openGroup === 'spirit')}
                  </div>
                </button>

                {openGroup === 'spirit' && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-line">
                    <div className="grid grid-cols-4 gap-2">
                      {SPIRIT_OPTIONS.map((opt) => {
                        const unlocked = isSpiritUnlocked(opt.key, coins);
                        const active = spirit === opt.key;
                        const previewing = previewSpirit === opt.key && !active;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => onSelectSpirit(opt.key)}
                            className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-[16px] border transition-all ${
                              active
                                ? 'border-primary bg-primary/15 text-glow'
                                : previewing
                                  ? 'border-primary/70 bg-primary/10 text-glow'
                                  : unlocked
                                    ? 'border-transparent bg-panel-bg text-text-main hover:border-line-strong'
                                    : 'border-transparent bg-panel-bg/60 text-text-muted opacity-75 hover:opacity-100'
                            }`}
                          >
                            {!unlocked && (
                              <IconLock className="w-2.5 h-2.5 text-text-muted absolute top-1.5 right-1.5" />
                            )}
                            <SpiritAvatar spirit={opt.key} size={36} />
                            <span className="text-[11px] leading-tight truncate w-full text-center font-medium">
                              {opt.label}
                            </span>
                            {!unlocked && (
                              <span className="text-[10px] font-hud tabular-hud text-text-muted leading-none">
                                {opt.tierTag}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. 提示音（默认折叠，选中即开启，再点一下取消静音） */}
              <div className="qz-counter-card">
                <button
                  type="button"
                  onClick={() => setOpenGroup((cur) => (cur === 'sound' ? null : 'sound'))}
                  className="w-full flex items-center justify-between gap-3 px-4 min-h-[54px] text-left hover:bg-panel-sub active:bg-panel-sub transition"
                >
                  <span className="qz-counter-title">提示音</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12.5px] text-text-muted truncate">
                      {soundEnabled ? activeSoundOpt.label : '已关闭'}
                    </span>
                    {chevron(openGroup === 'sound')}
                  </div>
                </button>

                {openGroup === 'sound' && (
                  <div className="px-4 pb-4 pt-3 border-t border-line">
                    <div className="grid grid-cols-3 gap-2">
                      {SOUND_OPTIONS.map((opt) => {
                        const unlocked = isSoundUnlocked(opt.key, coins);
                        const active = soundEnabled && soundTheme === opt.key;
                        const gap = Math.max(0, opt.minCoins - coins);
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => onSetSoundTheme(opt.key)}
                            className={`p-2.5 rounded-[16px] border text-left transition-all ${
                              active
                                ? 'border-primary bg-primary/15 text-glow'
                                : unlocked
                                  ? 'border-line bg-panel-bg text-text-main hover:border-primary/60'
                                  : 'border-line/70 bg-panel-bg/60 text-text-muted opacity-80 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="text-xs font-semibold truncate">{opt.label}</span>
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
                                ? '已启用'
                                : unlocked
                                  ? opt.minCoins <= 0
                                    ? '免费'
                                    : opt.desc
                                  : `${opt.tierTag} · 差¥${formatCompactAmount(gap)}`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. 宿主称谓（默认折叠） */}
              <div className="qz-counter-card">
                <button
                  type="button"
                  onClick={() => setOpenGroup((cur) => (cur === 'name' ? null : 'name'))}
                  className="w-full flex items-center justify-between gap-3 px-4 min-h-[54px] text-left hover:bg-panel-sub active:bg-panel-sub transition"
                >
                  <span className="qz-counter-title">宿主称谓</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12.5px] text-text-muted truncate">{hostName || '宿主'}</span>
                    {chevron(openGroup === 'name')}
                  </div>
                </button>

                {openGroup === 'name' && (
                  <div className="px-4 pb-4 pt-3 border-t border-line flex items-center gap-2">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value.slice(0, 12))}
                      placeholder="宿主"
                      className="flex-1 min-w-0 bg-panel-bg border border-line-strong rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSaveName(name.trim() || '宿主');
                        setOpenGroup(null);
                      }}
                      className="btn-hud-primary px-4 py-2 text-xs shrink-0"
                    >
                      保存
                    </button>
                  </div>
                )}
              </div>
              {/* 5. 账号与数据（默认折叠） */}
              <div className="qz-counter-card">
                <button
                  type="button"
                  onClick={() => setOpenGroup((cur) => (cur === 'data' ? null : 'data'))}
                  className="w-full flex items-center justify-between gap-3 px-4 min-h-[54px] text-left hover:bg-panel-sub active:bg-panel-sub transition"
                >
                  <span className="qz-counter-title">同步与备份</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12.5px] text-text-muted truncate">
                      {authToken
                        ? syncStatus === 'synced'
                          ? '已同步'
                          : syncStatus === 'syncing'
                            ? '同步中'
                            : '备份与同步'
                        : '导出与重置'}
                    </span>
                    {chevron(openGroup === 'data')}
                  </div>
                </button>

                {openGroup === 'data' && (
                  <div className="px-4 pb-4 pt-3 space-y-3 border-t border-line">

                  {authToken && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="qz-counter-title">登录账号</span>
                        <span className="text-xs text-text-muted">
                          {username ? `用户名「${username}」` : 'API token 登录，未绑定用户名'}
                        </span>
                      </div>
                      {!username && onBindCredentials && (
                        <div className="space-y-2 rounded-xl bg-panel-bg border border-line px-3 py-3">
                          <p className="text-xs text-text-muted leading-relaxed">
                            给这个账号再加一种登录方式：绑定用户名和密码。数据只有一份、不复制，API token 继续可用。
                          </p>
                          <input
                            type="text"
                            autoComplete="username"
                            autoCapitalize="none"
                            value={bindName}
                            onChange={(e) => { setBindName(e.target.value.slice(0, 20)); setBindError(''); }}
                            placeholder="用户名（2–20 位）"
                            aria-label="绑定用户名"
                            className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
                          />
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={bindPassword}
                            onChange={(e) => { setBindPassword(e.target.value.slice(0, 64)); setBindError(''); }}
                            placeholder="密码（6–64 位）"
                            aria-label="绑定密码"
                            className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
                          />
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={bindConfirm}
                            onChange={(e) => { setBindConfirm(e.target.value.slice(0, 64)); setBindError(''); }}
                            placeholder="再输一次密码"
                            aria-label="确认绑定密码"
                            className="w-full bg-panel-sub border border-line-strong rounded-xl px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
                          />
                          {bindError && <p role="alert" className="text-xs text-negative">{bindError}</p>}
                          <button
                            type="button"
                            disabled={bindLoading}
                            onClick={async () => {
                              if (bindPassword !== bindConfirm) { setBindError('两次输入的密码不一致'); return; }
                              setBindLoading(true);
                              const err = await onBindCredentials(bindName.trim(), bindPassword);
                              setBindLoading(false);
                              if (err) setBindError(err);
                              else { setBindPassword(''); setBindConfirm(''); }
                            }}
                            className="btn-hud-primary w-full min-h-[40px] text-xs font-semibold"
                          >
                            {bindLoading ? '绑定中…' : '绑定用户名+密码'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                    {authToken && (
                      <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="qz-counter-title">云端同步</span>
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
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-panel-bg border border-line">
                    <span className="font-hud text-xs text-text-muted truncate">
                      {`API Token ${maskToken(authToken)}`}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onCopyToken && (
                        <button
                          type="button"
                          onClick={onCopyToken}
                          className="btn-hud-ghost min-h-[30px] px-2.5 py-1 text-xs font-semibold"
                        >
                          复制
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-text-muted leading-relaxed">
                    以前的密钥就是这个 API token，同一回事、同一份数据。AI 记账等接口用它；绑定用户名只是多一种登录方式。
                  </p>
                  {onResetApiToken && (
                    resetConfirm ? (
                      <div className="space-y-2">
                        <p role="alert" className="text-xs text-negative">
                          重置后旧 token 立即失效，AI 那边要换新 token。账号数据不变。确认？
                        </p>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setResetConfirm(false)} className="btn-hud-ghost flex-1 min-h-[38px] text-xs font-semibold">取消</button>
                          <button
                            type="button"
                            onClick={async () => {
                              const err = await onResetApiToken();
                              setResetConfirm(false);
                              setResetError(err || '');
                            }}
                            className="flex-1 min-h-[38px] rounded-xl bg-negative text-white text-xs font-bold"
                          >
                            确认重置
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" onClick={() => { setResetError(''); setResetConfirm(true); }} className="btn-hud-ghost w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold text-negative">
                        重置 API Token
                      </button>
                    )
                  )}
                  {resetError && <p role="alert" className="text-xs text-negative">{resetError}</p>}
                  {onCopyApiGuide && (
                    <button
                      type="button"
                      onClick={onCopyApiGuide}
                      className="btn-hud-ghost w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold"
                    >
                      复制 AI 接入模板
                    </button>
                  )}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      className="qz-logout-btn"
                      aria-label={username ? `退出登录（当前账号 ${username}）` : '退出登录'}
                    >
                      退出登录{username ? `（${username}）` : ''}
                    </button>
                  )}
                </div>
              )}

                    <p className="text-xs text-text-muted leading-relaxed pt-1">
                      备份文件：把指令、账本、余额存成一个文件，可导入到另一个账号恢复；这和账号绑定是两回事，绑定在上方「登录账号」。
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button type="button" onClick={onExportData} className="btn-hud-ghost min-h-[38px] py-2 text-xs font-semibold">
                        导出备份文件
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!fileRef.current) return;
                          fileRef.current.value = '';
                          fileRef.current.click();
                        }}
                        className="btn-hud-ghost min-h-[38px] py-2 text-xs font-semibold"
                      >
                        导入备份文件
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
                      className="w-full min-h-[38px] rounded-xl bg-panel-bg border border-line py-2 text-xs text-text-muted hover:text-negative transition-colors"
                    >
                      重置全部数据
                    </button>
                  </div>
                )}
              </div>
        <div className="text-center">
          <button
            type="button"
            disabled={reloadingApp}
            onClick={handleForceReload}
            title="点击清理缓存并刷新到最新版本"
            className="text-[11px] font-mono tabular-nums text-text-muted/75 hover:text-text-main transition-colors disabled:opacity-50"
          >
            {reloadingApp ? '更新中…' : `${APP_VERSION} · 刷新版本`}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

