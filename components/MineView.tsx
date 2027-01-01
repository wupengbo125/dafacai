'use client';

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
  getSoundOption,
  getSpiritOption,
  getThemeOption,
  getWealthRank
} from '@/lib/cosmetics';
import {
  isSoundUnlocked,
  isSpiritUnlocked,
  isStyleUnlocked,
  type RarityTier,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type ThemeMode
} from '@/lib/host-domain';
import { maskToken, type SyncStatus } from '@/lib/cloud-sync';
import { SpiritAvatar } from '@/components/SpiritCompanion';
import { IconLock, IconSparkle } from '@/components/Icons';

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || 'dev';

export type MineSection = 'appearance' | 'spirit' | 'sound' | 'name' | 'api' | 'account' | 'data';

export interface MineViewProps {
  hostName: string;
  coins: number;
  streak: number;
  completed: number;
  themeMode: ThemeMode;
  styleTheme: StyleTheme;
  previewStyle?: StyleTheme | null;
  spirit: SpiritKey | null;
  previewSpirit?: SpiritKey | null;
  soundEnabled: boolean;
  soundTheme: SoundTheme;
  syncStatus: SyncStatus;
  authToken?: string | null;
  username: string | null;
  initialSection?: MineSection | null;
  onSaveName: (name: string) => void;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSetStyle: (style: StyleTheme) => void;
  onToggleSound: () => void;
  onSetSoundTheme: (theme: SoundTheme) => void;
  onSelectSpirit: (spirit: SpiritKey) => void;
  onCopyToken?: () => void;
  onResetApiToken?: () => Promise<string | null>;
  onCopyApiGuide?: () => void;
  onExportData: () => void;
  onImportFile: (file: File) => void;
  onResetAll: () => void;
  onBindCredentials?: (username: string, password: string) => Promise<string | null>;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<string | null>;
  onDeleteAccount?: (payload: { password?: string; confirm?: string }) => Promise<string | null>;
  onLogout: () => void;
  onNotify?: (msg: string, type: 'ok' | 'warn' | 'info') => void;
}

export function MineView({
  hostName,
  coins,
  streak,
  completed,
  themeMode,
  styleTheme,
  previewStyle,
  spirit,
  previewSpirit,
  soundEnabled,
  soundTheme,
  syncStatus,
  authToken,
  username,
  initialSection,
  onSaveName,
  onSetThemeMode,
  onSetStyle,
  onToggleSound,
  onSetSoundTheme,
  onSelectSpirit,
  onCopyToken,
  onResetApiToken,
  onCopyApiGuide,
  onExportData,
  onImportFile,
  onResetAll,
  onBindCredentials,
  onChangePassword,
  onDeleteAccount,
  onLogout,
  onNotify
}: MineViewProps) {
  const [openSection, setOpenSection] = useState<MineSection | null>(initialSection ?? null);
  const [name, setName] = useState(hostName || '宿主');
  const [skinRarity, setSkinRarity] = useState<RarityTier>(() => {
    const curOpt = TIERED_SKIN_OPTIONS.find((o) => o.key === styleTheme);
    return curOpt?.rarity || 'epic';
  });
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetError, setResetError] = useState('');
  const [reloadingApp, setReloadingApp] = useState(false);
  const [bindUser, setBindUser] = useState('');
  const [bindPass, setBindPass] = useState('');
  const [bindBusy, setBindBusy] = useState(false);
  const [bindErr, setBindErr] = useState('');
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [changePassBusy, setChangePassBusy] = useState(false);
  const [changePassErr, setChangePassErr] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(hostName || '宿主');
  }, [hostName]);

  useEffect(() => {
    if (initialSection) setOpenSection(initialSection);
  }, [initialSection]);

  const handleForceReload = async () => {
    if (reloadingApp) return;
    setReloadingApp(true);
    try {
      const probe = await fetch(`/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!probe.ok) throw new Error('offline');
    } catch {
      setReloadingApp(false);
      onNotify?.('当前离线，暂无法刷新版本', 'warn');
      return;
    }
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

  const rank = getWealthRank(coins);
  const nextRank = getNextWealthRank(coins);
  const nextGap = nextRank ? Math.max(0, nextRank.minCoins - coins) : 0;
  const rankProgress = (() => {
    if (!nextRank) return 1;
    if (!Number.isFinite(rank.minCoins)) return coins >= 0 ? 1 : 0;
    const span = nextRank.minCoins - rank.minCoins;
    if (span <= 0) return 0;
    return Math.min(1, Math.max(0, (coins - rank.minCoins) / span));
  })();

  const activeSkinOpt = getThemeOption(styleTheme);
  const activeModeOpt = MODE_OPTIONS.find((o) => o.key === themeMode) || MODE_OPTIONS[0];
  const activeSpiritOpt = spirit ? getSpiritOption(spirit) : null;
  const activeSoundOpt = getSoundOption(soundTheme);
  const backupLabel =
    syncStatus === 'synced'
      ? '云端自动保存'
      : syncStatus === 'syncing'
        ? '保存中…'
        : syncStatus === 'offline'
          ? '离线待保存'
          : '手动导出/导入';

  const toggleSection = (sec: MineSection) => {
    setOpenSection((cur) => (cur === sec ? null : sec));
  };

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
    <div className="space-y-3">
      {/* 宿主身份卡 */}
      <div className="qz-host-ticket">
        <div className="flex items-center gap-3.5">
          {spirit ? (
            <span className="qz-host-avatar">
              <SpiritAvatar spirit={spirit} size={56} />
            </span>
          ) : (
            <span className="qz-host-monogram" aria-hidden="true">
              {(hostName || '宿').slice(0, 1)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="qz-host-name">{hostName || '宿主'}</span>
              <span className="qz-rank-pill">{rank.label}</span>
            </div>
            <div className="text-[12px] text-text-muted mt-1 truncate">
              {username ? `账号 ${username}` : activeSpiritOpt ? `${activeSpiritOpt.label}伴行中` : '宿主终端在线'}
            </div>
          </div>
        </div>

        <div className="qz-mine-stats mt-4 pt-3.5 border-t border-line">
          <div>
            <div className="qz-mine-stat-value font-hud tabular-hud">{streak} 次</div>
            <div className="qz-mine-stat-label">连胜</div>
          </div>
          <div>
            <div className="qz-mine-stat-value font-hud tabular-hud">{completed} 笔</div>
            <div className="qz-mine-stat-label">已执行</div>
          </div>
        </div>

        <div className="mt-3.5">
          <div className="flex items-center justify-between text-[11px] text-text-muted">
            <span>
              {nextRank
                ? `距「${nextRank.label}」还差 ¥${nextGap < 10000 ? Math.round(nextGap).toLocaleString('zh-CN') : formatCompactAmount(nextGap)}`
                : '已达最高等级'}
            </span>
            {nextRank && <span className="font-hud tabular-hud">{nextRank.tierTag}</span>}
          </div>
          <div className="qz-rank-bar" aria-hidden="true">
            <span style={{ width: `${Math.round(rankProgress * 100)}%` }} />
          </div>
        </div>
      </div>

      {/* 个性化与系统设置：全部页内直接展开，不弹重复设置窗 */}
      <div className="space-y-2.5">
        {/* 1. 界面皮肤（保留全部自由可选皮肤） */}
        <div className="qz-counter-card">
          <button
            type="button"
            aria-expanded={openSection === 'appearance'}
            onClick={() => toggleSection('appearance')}
            className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
          >
            <span className="qz-counter-title">界面皮肤</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[12px] text-text-muted truncate">
                {activeSkinOpt.label} · {activeModeOpt.label}
              </span>
              {chevron(openSection === 'appearance')}
            </div>
          </button>

          {openSection === 'appearance' && (
            <div className="px-4 pb-4 pt-3 space-y-3.5 border-t border-line">
              <div className="grid grid-cols-3 gap-1 bg-panel-sub p-1 rounded-xl">
                {MODE_OPTIONS.map((opt) => {
                  const active = themeMode === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSetThemeMode(opt.key)}
                      className={`min-h-[38px] py-1 rounded-lg text-xs border transition-colors ${
                        active
                          ? 'bg-panel-bg text-text-main font-semibold border-line'
                          : 'border-transparent text-text-muted hover:text-text-main font-medium'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {BASE_ACCENT_OPTIONS.map((opt) => {
                  const active = styleTheme === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSetStyle(opt.key)}
                      className={`min-h-[52px] py-2 px-1 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                        active
                          ? 'border-primary bg-primary/12 text-glow font-semibold'
                          : 'border-line bg-panel-sub/50 text-text-main hover:border-primary/50'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-line-strong"
                        style={{ background: opt.swatch }}
                      />
                      <span className="text-[11px] leading-none truncate max-w-full">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-1 bg-panel-sub p-1 rounded-xl">
                {(['epic', 'legendary', 'mythic'] as RarityTier[]).map((tier) => {
                  const active = skinRarity === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setSkinRarity(tier)}
                      className={`min-h-[36px] py-1 rounded-lg text-xs border transition-colors ${
                        active
                          ? 'bg-panel-bg text-text-main font-semibold border-line'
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
                  const unlocked = isStyleUnlocked(opt.key, coins);
                  const active = styleTheme === opt.key;
                  const previewing = previewStyle === opt.key && !active;
                  const gap = Math.max(0, minCoins - coins);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onSetStyle(opt.key)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        active
                          ? 'border-primary bg-primary/12 text-glow'
                          : previewing
                            ? 'border-primary/70 bg-primary/10 text-glow'
                            : unlocked
                              ? 'border-line bg-panel-sub/50 text-text-main hover:border-primary/50'
                              : 'border-line/70 bg-panel-sub/30 text-text-muted opacity-80 hover:opacity-100'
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
                                : `差 ¥${formatCompactAmount(gap)}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 2. 伴行灵兽 */}
        <div className="qz-counter-card">
          <button
            type="button"
            aria-expanded={openSection === 'spirit'}
            onClick={() => toggleSection('spirit')}
            className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
          >
            <span className="qz-counter-title">伴行灵兽</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[12px] text-text-muted truncate">
                {activeSpiritOpt ? activeSpiritOpt.label : '已隐藏'}
              </span>
              {chevron(openSection === 'spirit')}
            </div>
          </button>

          {openSection === 'spirit' && (
            <div className="px-3.5 pb-3.5 pt-3 border-t border-line">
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
                      className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-xl border transition-all ${
                        active
                          ? 'border-primary bg-primary/12 text-glow'
                          : previewing
                            ? 'border-primary/70 bg-primary/10 text-glow'
                            : unlocked
                              ? 'border-transparent bg-panel-sub/50 text-text-main hover:border-line-strong'
                              : 'border-transparent bg-panel-sub/30 text-text-muted opacity-75 hover:opacity-100'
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
                        <span className="text-[11px] font-hud tabular-hud text-text-muted leading-none">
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

        {/* 3. 提示音 */}
        <div className="qz-counter-card">
          <button
            type="button"
            aria-expanded={openSection === 'sound'}
            onClick={() => toggleSection('sound')}
            className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
          >
            <span className="qz-counter-title">提示音</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[12px] text-text-muted truncate">
                {soundEnabled ? activeSoundOpt.label : '已关闭'}
              </span>
              {chevron(openSection === 'sound')}
            </div>
          </button>

          {openSection === 'sound' && (
            <div className="px-4 pb-4 pt-3 border-t border-line space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-text-sub">操作与结算提示音</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  onClick={onToggleSound}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    soundEnabled
                      ? 'bg-primary text-btn-ink border-primary'
                      : 'bg-panel-sub text-text-muted border-line-strong'
                  }`}
                >
                  {soundEnabled ? '已开启' : '已静音'}
                </button>
              </div>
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
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'border-primary bg-primary/12 text-glow'
                          : unlocked
                            ? 'border-line bg-panel-sub/50 text-text-main hover:border-primary/50'
                            : 'border-line/70 bg-panel-sub/30 text-text-muted opacity-80 hover:opacity-100'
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
                      <div className="text-[11px] font-hud tabular-hud text-text-muted leading-tight">
                        {active
                          ? '已启用'
                          : unlocked
                            ? opt.minCoins <= 0
                              ? '免费'
                              : opt.desc
                            : `差 ¥${formatCompactAmount(gap)}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 4. 宿主称谓 */}
        <div className="qz-counter-card">
          <button
            type="button"
            aria-expanded={openSection === 'name'}
            onClick={() => toggleSection('name')}
            className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
          >
            <span className="qz-counter-title">宿主称谓</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[12px] text-text-muted truncate">{hostName || '宿主'}</span>
              {chevron(openSection === 'name')}
            </div>
          </button>

          {openSection === 'name' && (
            <div className="px-4 pb-4 pt-3 border-t border-line flex items-center gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 12))}
                placeholder="宿主"
                className="flex-1 min-w-0 bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveName(name.trim() || '宿主');
                  setOpenSection(null);
                }}
                className="btn-hud-primary min-h-[42px] px-4 text-xs shrink-0"
              >
                保存
              </button>
            </div>
          )}
        </div>

        {/* 5. AI 与 API 接入 */}
        {authToken && (
          <div className="qz-counter-card">
            <button
              type="button"
              aria-expanded={openSection === 'api'}
              onClick={() => toggleSection('api')}
              className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
            >
              <span className="qz-counter-title">AI 与 API 接入</span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[12px] text-text-muted truncate">API Token</span>
                {chevron(openSection === 'api')}
              </div>
            </button>

            {openSection === 'api' && (
              <div className="px-4 pb-4 pt-3 space-y-2.5 border-t border-line">
                <p className="text-[12px] text-text-muted leading-relaxed">
                  将令牌配给 AI 技能，即可远程新建/编辑任务、上传动图、插队结算与记账。
                </p>
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-panel-sub border border-line">
                  <span className="font-hud text-xs text-text-muted truncate">
                    {`Token ${maskToken(authToken)}`}
                  </span>
                  {onCopyToken && (
                    <button
                      type="button"
                      onClick={onCopyToken}
                      className="btn-hud-ghost min-h-[34px] px-3 py-1 text-xs font-semibold shrink-0"
                    >
                      复制
                    </button>
                  )}
                </div>

                {onCopyApiGuide && (
                  <button
                    type="button"
                    onClick={onCopyApiGuide}
                    className="btn-hud-ghost w-full min-h-[42px] px-3 text-xs font-semibold"
                  >
                    复制完整 API 接入说明
                  </button>
                )}

                {onResetApiToken && (
                  resetConfirm ? (
                    <div className="space-y-2">
                      <p role="alert" className="text-xs text-negative">
                        重置后旧 Token 立即失效，数据不变，确认重置？
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setResetConfirm(false)}
                          className="btn-hud-ghost flex-1 min-h-[42px] text-xs font-semibold"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const err = await onResetApiToken();
                            setResetConfirm(false);
                            setResetError(err || '');
                          }}
                          className="flex-1 min-h-[42px] rounded-xl bg-negative text-btn-ink text-xs font-bold"
                        >
                          确认重置
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setResetError('');
                        setResetConfirm(true);
                      }}
                      className="btn-hud-ghost w-full min-h-[42px] px-3 text-xs font-semibold text-negative"
                    >
                      重置 Token
                    </button>
                  )
                )}
                {resetError && <p role="alert" className="text-xs text-negative">{resetError}</p>}
              </div>
            )}
          </div>
        )}

        {/* 5.5 设置用户名和密码（仅老密钥账号显示，设完自动隐藏） */}
        {!username && onBindCredentials && (
          <div className="qz-counter-card">
            <button
              type="button"
              aria-expanded={openSection === 'account'}
              onClick={() => toggleSection('account')}
              className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
            >
              <span className="qz-counter-title">设置用户名和密码</span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[12px] text-text-muted truncate">未设置</span>
                {chevron(openSection === 'account')}
              </div>
            </button>

            {openSection === 'account' && (
              <form
                className="px-4 pb-4 pt-3 space-y-2.5 border-t border-line"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (bindBusy) return;
                  setBindErr('');
                  setBindBusy(true);
                  const err = await onBindCredentials(bindUser.trim(), bindPass);
                  setBindBusy(false);
                  if (err) {
                    setBindErr(err);
                  } else {
                    setBindUser('');
                    setBindPass('');
                    setOpenSection(null);
                  }
                }}
              >
                <p className="text-[12px] text-text-muted leading-relaxed">
                  绑定后可直接用用户名和密码登录，原有记录全部保留。
                </p>
                <input
                  type="text"
                  value={bindUser}
                  onChange={(e) => setBindUser(e.target.value)}
                  placeholder="用户名（2–24 位）"
                  autoComplete="username"
                  className="input-hud w-full text-sm"
                />
                <input
                  type="password"
                  value={bindPass}
                  onChange={(e) => setBindPass(e.target.value)}
                  placeholder="密码（至少 6 位）"
                  autoComplete="new-password"
                  className="input-hud w-full text-sm"
                />
                {bindErr && <p className="text-[12px] text-negative">{bindErr}</p>}
                <button
                  type="submit"
                  disabled={bindBusy || !bindUser.trim() || bindPass.length < 6}
                  className="btn-hud-primary w-full min-h-[42px] py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {bindBusy ? '保存中…' : '保存设置'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* 5.6 修改密码（已设置用户名+密码的账号显示） */}
        {username && onChangePassword && (
          <div className="qz-counter-card">
            <button
              type="button"
              aria-expanded={openSection === 'account'}
              onClick={() => toggleSection('account')}
              className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
            >
              <span className="qz-counter-title">修改密码</span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[12px] text-text-muted truncate">{username}</span>
                {chevron(openSection === 'account')}
              </div>
            </button>

            {openSection === 'account' && (
              <form
                className="px-4 pb-4 pt-3 space-y-2.5 border-t border-line"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (changePassBusy) return;
                  if (!currentPass || !newPass || !confirmPass) {
                    setChangePassErr('请完整填写原密码和新密码');
                    return;
                  }
                  if (newPass.length < 6 || newPass.length > 64) {
                    setChangePassErr('密码需为 6–64 位，自己记得住就行');
                    return;
                  }
                  if (newPass !== confirmPass) {
                    setChangePassErr('两次输入的新密码不一致');
                    return;
                  }
                  setChangePassErr('');
                  setChangePassBusy(true);
                  const err = await onChangePassword(currentPass, newPass);
                  setChangePassBusy(false);
                  if (err) {
                    setChangePassErr(err);
                  } else {
                    setCurrentPass('');
                    setNewPass('');
                    setConfirmPass('');
                    setOpenSection(null);
                  }
                }}
              >
                <p className="text-[12px] text-text-muted leading-relaxed">
                  修改后当前设备保持登录，下次请使用新密码登录。
                </p>
                <input
                  type="password"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  placeholder="当前密码"
                  autoComplete="current-password"
                  className="input-hud w-full text-sm"
                />
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="新密码（6–64 位）"
                  autoComplete="new-password"
                  className="input-hud w-full text-sm"
                />
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="确认新密码"
                  autoComplete="new-password"
                  className="input-hud w-full text-sm"
                />
                {changePassErr && <p className="text-[12px] text-negative">{changePassErr}</p>}
                <button
                  type="submit"
                  disabled={changePassBusy || !currentPass || !newPass || !confirmPass}
                  className="btn-hud-primary w-full min-h-[42px] py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {changePassBusy ? '修改中…' : '确认修改'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* 6. 数据备份 */}
        <div className="qz-counter-card">
          <button
            type="button"
            aria-expanded={openSection === 'data'}
            onClick={() => toggleSection('data')}
            className="w-full flex items-center justify-between gap-3 px-4 min-h-[52px] text-left hover:bg-panel-sub/60 active:bg-panel-sub transition"
          >
            <span className="qz-counter-title">数据备份</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[12px] text-text-muted truncate">{backupLabel}</span>
              {chevron(openSection === 'data')}
            </div>
          </button>

          {openSection === 'data' && (
            <div className="px-4 pb-4 pt-3 space-y-3 border-t border-line">
              <p className="text-[12px] text-text-muted leading-relaxed">
                登录账号后进度会自动云端保存，换设备登录即同步；也可手动导出 JSON 留底。
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportData}
                  className="btn-hud-ghost min-h-[42px] py-2 text-xs font-semibold"
                >
                  导出备份
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!fileRef.current) return;
                    fileRef.current.value = '';
                    fileRef.current.click();
                  }}
                  className="btn-hud-ghost min-h-[42px] py-2 text-xs font-semibold"
                >
                  导入备份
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
                className="w-full min-h-[42px] rounded-xl bg-panel-sub border border-line py-2 text-xs text-text-muted hover:text-negative transition-colors"
              >
                重置全部数据
              </button>
              {onDeleteAccount && !deleteOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteOpen(true);
                    setDeleteInput('');
                    setDeleteErr('');
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-panel-sub border border-line py-2 text-xs text-negative/80 hover:text-negative transition-colors"
                >
                  注销账号
                </button>
              )}
              {onDeleteAccount && deleteOpen && (
                <div className="rounded-xl border border-negative/30 bg-negative/5 p-3 space-y-2.5">
                  <p className="text-[12px] text-negative leading-relaxed">
                    注销后会永久删除当前账号和云端数据，用户名会立即释放且无法恢复。
                  </p>
                  <input
                    type={username ? 'password' : 'text'}
                    value={deleteInput}
                    onChange={(e) => setDeleteInput(e.target.value)}
                    placeholder={username ? '输入当前账号密码确认' : '输入「注销」确认'}
                    autoComplete="current-password"
                    className="input-hud w-full text-sm"
                  />
                  {deleteErr && <p className="text-[12px] text-negative">{deleteErr}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => {
                        setDeleteOpen(false);
                        setDeleteInput('');
                        setDeleteErr('');
                      }}
                      className="btn-hud-ghost min-h-[40px] py-1.5 text-xs font-semibold"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy || !deleteInput.trim()}
                      onClick={async () => {
                        if (deleteBusy) return;
                        setDeleteErr('');
                        setDeleteBusy(true);
                        const err = await onDeleteAccount(
                          username ? { password: deleteInput } : { confirm: deleteInput.trim() }
                        );
                        setDeleteBusy(false);
                        if (err) {
                          setDeleteErr(err);
                        } else {
                          setDeleteOpen(false);
                          setDeleteInput('');
                        }
                      }}
                      className="min-h-[40px] rounded-xl bg-negative text-btn-ink py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      {deleteBusy ? '注销中…' : '确认注销'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="qz-logout-btn"
        aria-label={username ? `退出登录（当前账号 ${username}）` : '退出登录'}
      >
        退出登录
      </button>

      <div className="text-center pt-1 pb-2">
        <button
          type="button"
          disabled={reloadingApp}
          onClick={handleForceReload}
          title="点击清理缓存并刷新到最新版本"
          className="min-h-[44px] px-4 inline-flex items-center justify-center text-[11px] font-mono tabular-nums text-text-muted/75 hover:text-text-main transition-colors disabled:opacity-50"
        >
          {reloadingApp ? '更新中…' : `version: ${APP_VERSION} · 刷新`}
        </button>
      </div>
    </div>
  );
}
