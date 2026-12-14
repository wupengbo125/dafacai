'use client';

import {
  RARITY_META,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type UnlockRewardPayload
} from '@/lib/host-data';
import { IconClose, IconSparkle } from '@/components/Icons';
import { SpiritAvatar } from '@/components/SpiritCompanion';
import { useModalEffects } from '@/components/useModalEffects';

export function UnlockRewardModal({
  payload,
  currentStyle,
  currentSpirit,
  soundEnabled,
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
  soundEnabled: boolean;
  currentSound: SoundTheme;
  onUseStyle: (style: StyleTheme) => void;
  onUseSpirit: (spirit: SpiritKey) => void;
  onUseSound: (sound: SoundTheme) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}) {
  useModalEffects(Boolean(payload), onClose);
  if (!payload) return null;
  const { rankUp, skins, spirits, sounds } = payload;
  const hasRewards = skins.length > 0 || spirits.length > 0 || sounds.length > 0;
  const activeSpirit = currentSpirit;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-frame-wrap w-full max-w-[380px] animate-modal-pop"
      >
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
                  const used = soundEnabled && currentSound === opt.key;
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
              随时可在右上角「设置」中展开切换更多皮肤与灵兽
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
