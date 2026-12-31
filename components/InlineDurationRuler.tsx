'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  clampDurationMinutes
} from '@/lib/directive-timer';
import { SoundFX } from '@/lib/sound';

const TICK_PITCH_PX = 12;
const MINUTES_LIST = Array.from(
  { length: MAX_DURATION_MINUTES - MIN_DURATION_MINUTES + 1 },
  (_, idx) => MIN_DURATION_MINUTES + idx
);

export interface InlineDurationRulerProps {
  initialMinutes: number;
  defaultMinutes: number;
  variant: 'compact' | 'classic';
  extraClass?: string;
  onConfirm: (minutes: number) => void;
  onCancel: () => void;
}

export function InlineDurationRuler({
  initialMinutes,
  defaultMinutes,
  variant,
  extraClass = '',
  onConfirm,
  onCancel
}: InlineDurationRulerProps) {
  const safeInitial = clampDurationMinutes(initialMinutes);
  const safeDefault = clampDurationMinutes(defaultMinutes);

  const [selectedMin, setSelectedMin] = useState<number>(safeInitial);
  const [pulseKey, setPulseKey] = useState(0);

  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const selectedRef = useRef<number>(safeInitial);
  const readyRef = useRef(false);

  const mouseDragRef = useRef<{ active: boolean; startX: number; startScrollLeft: number }>({
    active: false,
    startX: 0,
    startScrollLeft: 0
  });

  const scrollLeftForMinute = (min: number) => (min - MIN_DURATION_MINUTES) * TICK_PITCH_PX;

  const minuteFromScrollLeft = (scrollLeft: number) =>
    clampDurationMinutes(Math.round(scrollLeft / TICK_PITCH_PX) + MIN_DURATION_MINUTES);

  // Instant initial alignment on mount without firing tick audio
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollLeft = scrollLeftForMinute(safeInitial);
    selectedRef.current = safeInitial;
    const id = window.requestAnimationFrame(() => {
      readyRef.current = true;
    });
    return () => {
      window.cancelAnimationFrame(id);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, [safeInitial]);

  // Esc to cancel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onConfirm(selectedRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, onConfirm]);

  const syncFromScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const nextMin = minuteFromScrollLeft(el.scrollLeft);
    if (nextMin !== selectedRef.current) {
      selectedRef.current = nextMin;
      setSelectedMin(nextMin);
      if (readyRef.current) {
        const isMajor = nextMin % 5 === 0;
        setPulseKey((k) => k + 1);
        SoundFX.dialTick(isMajor);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(isMajor ? 8 : 4);
        }
      }
    }
  }, []);

  const handleScroll = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        syncFromScroll();
      });
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      syncFromScroll();
    }, 110);
  }, [syncFromScroll]);

  const scrollToMinute = useCallback((min: number) => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = clampDurationMinutes(min);
    SoundFX.unlock();
    el.scrollTo({
      left: scrollLeftForMinute(clamped),
      behavior: 'smooth'
    });
  }, []);

  const handleMousePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    SoundFX.unlock();
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    mouseDragRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft
    };
  };

  const handleMousePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mouseDragRef.current.active) return;
    const el = trackRef.current;
    if (!el) return;
    const dx = e.clientX - mouseDragRef.current.startX;
    el.scrollLeft = mouseDragRef.current.startScrollLeft - dx;
  };

  const handleMousePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mouseDragRef.current.active) return;
    mouseDragRef.current.active = false;
    const el = trackRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  const isDiffFromDefault = selectedMin !== safeDefault;
  const boxClass =
    variant === 'classic'
      ? 'rounded-xl bg-panel-sub border border-primary/45 px-3 py-2 space-y-1.5 select-none'
      : `world-timer-box !flex-col !items-stretch !gap-1.5 !py-2 !px-2.5 border-primary/45 select-none ${extraClass}`;

  return (
    <div
      data-no-dbltap="true"
      className={boxClass}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {/* Top Row: Cancel | Live Integer Readout + Reset pill | Confirm */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onCancel}
          aria-label="取消调整时长"
          className="w-9 h-8 rounded-lg flex items-center justify-center text-text-muted hover:text-text-main hover:bg-panel-bg/60 transition-colors shrink-0"
        >
          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>

        <div className="flex items-center justify-center gap-2 min-w-0">
          <div className="flex items-baseline gap-1">
            <span
              key={pulseKey}
              className="font-hud tabular-hud text-xl font-bold leading-none text-glow animate-dial-pop"
            >
              {selectedMin}
            </span>
            <span className="text-[11px] font-medium text-text-muted">分钟</span>
          </div>

          {isDiffFromDefault && (
            <button
              type="button"
              onClick={() => scrollToMinute(safeDefault)}
              className="min-h-[28px] px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-panel-bg/70 border border-line text-text-sub hover:text-text-main hover:border-primary/40 transition-colors shrink-0"
            >
              默认 {safeDefault}分
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onConfirm(selectedMin)}
          aria-label="确认本轮时长"
          className="h-8 px-3 rounded-lg flex items-center justify-center gap-1 text-xs font-semibold bg-primary text-btn-ink shadow-sm active:scale-95 transition-transform shrink-0"
        >
          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 8.5l3 3 6-6.5" />
          </svg>
        </button>
      </div>

      {/* Bottom Row: [-] | Native Horizontal Precision Ruler | [+] */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => scrollToMinute(selectedMin - 1)}
          disabled={selectedMin <= MIN_DURATION_MINUTES}
          aria-label="减少 1 分钟"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold text-text-sub hover:text-text-main hover:bg-panel-bg/60 disabled:opacity-30 active:scale-90 transition-all shrink-0"
        >
          −
        </button>

        <div
          className="relative flex-1 min-w-0 h-9"
          onTouchStart={(e) => {
            SoundFX.unlock();
            e.stopPropagation();
          }}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          {/* Fixed Center Reticle Needle */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 bottom-2.5 z-10 -translate-x-1/2 flex flex-col items-center"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_6px_rgba(var(--primary-rgb),0.75)]" />
            <span className="w-[2px] flex-1 rounded-full bg-primary/95" />
          </div>

          {/* Native Compositor Scroll-Snap Track */}
          <div
            ref={trackRef}
            role="slider"
            aria-label="左右滑动调整本轮时长"
            aria-valuemin={MIN_DURATION_MINUTES}
            aria-valuemax={MAX_DURATION_MINUTES}
            aria-valuenow={selectedMin}
            tabIndex={0}
            onScroll={handleScroll}
            onPointerDown={handleMousePointerDown}
            onPointerMove={handleMousePointerMove}
            onPointerUp={handleMousePointerUp}
            onPointerCancel={handleMousePointerUp}
            onWheel={handleWheel}
            onClick={(e) => {
              const tick = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-min]');
              if (tick?.dataset.min) {
                scrollToMinute(Number(tick.dataset.min));
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                scrollToMinute(selectedMin - 1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                scrollToMinute(selectedMin + 1);
              }
            }}
            className="duration-ruler-track relative flex items-start overflow-x-auto h-full cursor-grab active:cursor-grabbing rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/65"
            style={{
              maskImage:
                'linear-gradient(90deg, transparent 0%, black 18%, black 82%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 18%, black 82%, transparent 100%)'
            }}
          >
            <div
              aria-hidden="true"
              className="shrink-0"
              style={{ width: `calc(50% - ${TICK_PITCH_PX / 2}px)` }}
            />

            {MINUTES_LIST.map((min) => {
              const isMajor = min % 10 === 0 || min === 1;
              const isMedium = !isMajor && min % 5 === 0;
              const isSelected = min === selectedMin;
              const isDefault = min === safeDefault;

              return (
                <span
                  key={min}
                  data-min={min}
                  aria-hidden="true"
                  style={{ width: `${TICK_PITCH_PX}px` }}
                  className="shrink-0 snap-center flex flex-col items-center pt-1.5 cursor-pointer"
                >
                  <span
                    className={`block rounded-full transition-colors ${
                      isSelected
                        ? 'w-[2px] h-5 bg-primary'
                        : isMajor
                          ? 'w-[1.5px] h-4 bg-text-main/70'
                          : isMedium
                            ? 'w-[1.5px] h-3 bg-text-sub/55'
                            : 'w-[1px] h-2 bg-text-muted/35'
                    }`}
                  />
                  <span className="h-3 mt-0.5 flex items-center justify-center">
                    {isMajor ? (
                      <span
                        className={`font-hud tabular-hud text-[9px] leading-none whitespace-nowrap ${
                          isSelected ? 'text-glow font-bold' : 'text-text-muted'
                        }`}
                      >
                        {min}
                      </span>
                    ) : isDefault ? (
                      <span className="w-1 h-1 rounded-full bg-primary/65" />
                    ) : null}
                  </span>
                </span>
              );
            })}

            <div
              aria-hidden="true"
              className="shrink-0"
              style={{ width: `calc(50% - ${TICK_PITCH_PX / 2}px)` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollToMinute(selectedMin + 1)}
          disabled={selectedMin >= MAX_DURATION_MINUTES}
          aria-label="增加 1 分钟"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold text-text-sub hover:text-text-main hover:bg-panel-bg/60 disabled:opacity-30 active:scale-90 transition-all shrink-0"
        >
          +
        </button>
      </div>
    </div>
  );
}
