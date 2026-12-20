'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomSheet } from '@/components/BottomSheet';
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

export interface DurationRulerSheetProps {
  initialMinutes: number;
  defaultMinutes: number;
  onConfirm: (minutes: number) => void;
  onClose: () => void;
}

export function DurationRulerSheet({
  initialMinutes,
  defaultMinutes,
  onConfirm,
  onClose
}: DurationRulerSheetProps) {
  const safeInitial = clampDurationMinutes(initialMinutes);
  const safeDefault = clampDurationMinutes(defaultMinutes);

  const [selectedMin, setSelectedMin] = useState<number>(safeInitial);
  const [pulseKey, setPulseKey] = useState(0);

  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const selectedRef = useRef<number>(safeInitial);
  const readyRef = useRef(false);

  // Desktop mouse drag-to-scroll state (touch uses native compositor scroll-snap)
  const mouseDragRef = useRef<{ active: boolean; startX: number; startScrollLeft: number }>({
    active: false,
    startX: 0,
    startScrollLeft: 0
  });

  const scrollLeftForMinute = (min: number) => (min - MIN_DURATION_MINUTES) * TICK_PITCH_PX;

  const minuteFromScrollLeft = (scrollLeft: number) =>
    clampDurationMinutes(Math.round(scrollLeft / TICK_PITCH_PX) + MIN_DURATION_MINUTES);

  // Position ruler instantly on mount without firing tick sound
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
    // Fallback for older iOS Safari without scrollend
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      syncFromScroll();
    }, 120);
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
      el.scrollLeft += e.deltaY;
    }
  };

  const isDiffFromDefault = selectedMin !== safeDefault;

  return (
    <BottomSheet
      title="本次时长"
      subtitle="仅调整本轮，不改任务池默认"
      desktopMaxWidth="md:max-w-[420px]"
      onClose={onClose}
    >
      <div className="pt-1 pb-2 space-y-5 select-none">
        {/* Live Tabular Readout above ruler (zero thumb occlusion) */}
        <div className="flex flex-col items-center justify-center gap-2 pt-1">
          <div className="flex items-baseline justify-center gap-1.5">
            <span
              key={pulseKey}
              className="font-hud tabular-hud text-4xl font-bold leading-none text-glow animate-dial-pop"
            >
              {selectedMin}
            </span>
            <span className="text-sm font-medium text-text-muted">分钟</span>
          </div>

          <div className="min-h-[28px] flex items-center justify-center">
            {isDiffFromDefault ? (
              <button
                type="button"
                onClick={() => scrollToMinute(safeDefault)}
                className="px-3 py-1 rounded-full text-xs font-medium bg-panel-sub border border-line text-text-sub hover:text-text-main hover:border-primary/40 transition-colors"
              >
                恢复默认（{safeDefault} 分）
              </button>
            ) : (
              <span className="text-xs text-text-muted">默认时长</span>
            )}
          </div>
        </div>

        {/* Precision Horizontal Tick Ruler */}
        <div
          className="relative -mx-4"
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
            className="pointer-events-none absolute left-1/2 top-0 bottom-4 z-10 -translate-x-1/2 flex flex-col items-center"
          >
            <span className="w-2 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(var(--primary-rgb),0.75)]" />
            <span className="w-[2px] flex-1 rounded-full bg-primary shadow-[0_0_8px_rgba(var(--primary-rgb),0.6)]" />
          </div>

          {/* Native Compositor Scroll-Snap Track with Dual-Edge Fade Mask */}
          <div
            ref={trackRef}
            role="slider"
            aria-label="拖动调整本轮时长（分钟）"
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
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                scrollToMinute(selectedMin - 1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                scrollToMinute(selectedMin + 1);
              }
            }}
            className="duration-ruler-track relative flex items-start overflow-x-auto py-3 cursor-grab active:cursor-grabbing focus:outline-none"
            style={{
              maskImage:
                'linear-gradient(90deg, transparent 0%, black 16%, black 84%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 16%, black 84%, transparent 100%)'
            }}
          >
            {/* Left spacer centers tick 1 away from screen edge */}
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
                <button
                  key={min}
                  type="button"
                  tabIndex={-1}
                  onClick={() => scrollToMinute(min)}
                  style={{ width: `${TICK_PITCH_PX}px` }}
                  className="shrink-0 snap-center flex flex-col items-center pt-2 focus:outline-none group"
                >
                  <span
                    className={`block rounded-full transition-colors ${
                      isSelected
                        ? 'w-[2px] h-8 bg-primary'
                        : isMajor
                          ? 'w-[1.5px] h-7 bg-text-main/70 group-hover:bg-primary/80'
                          : isMedium
                            ? 'w-[1.5px] h-5 bg-text-sub/55'
                            : 'w-[1px] h-3.5 bg-text-muted/35'
                    }`}
                  />
                  <span className="h-4 mt-1.5 flex items-center justify-center">
                    {isMajor ? (
                      <span
                        className={`font-hud tabular-hud text-[10px] leading-none whitespace-nowrap ${
                          isSelected ? 'text-glow font-bold' : 'text-text-muted'
                        }`}
                      >
                        {min}
                      </span>
                    ) : isDefault ? (
                      <span
                        aria-hidden="true"
                        className="w-1 h-1 rounded-full bg-primary/65"
                      />
                    ) : null}
                  </span>
                </button>
              );
            })}

            {/* Right spacer centers tick 120 */}
            <div
              aria-hidden="true"
              className="shrink-0"
              style={{ width: `calc(50% - ${TICK_PITCH_PX / 2}px)` }}
            />
          </div>
        </div>

        {/* Confirm / Cancel Bar */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="btn-hud-ghost min-h-[46px] text-sm font-medium"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirm(selectedMin)}
            className="btn-hud-primary min-h-[46px] text-sm font-semibold tracking-wide"
          >
            确定
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
