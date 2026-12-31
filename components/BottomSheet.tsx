'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { IconClose } from '@/components/Icons';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useModalEffects } from '@/components/useModalEffects';

interface BottomSheetProps {
  title?: string;
  subtitle?: string;
  desktopMaxWidth?: string;
  fullHeight?: boolean;
  zIndex?: number;
  onClose: () => void;
  children: React.ReactNode;
}

// sheet 套 sheet 时后一层 z 序更高，逐层退回。
const SheetDepthContext = createContext(0);

function isFormTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

/**
 * 全站统一二级界面：底部上滑 sheet（Framer Motion 弹簧）。
 * 顶部拖拽把手 + 右上角关闭，点遮罩/下滑关闭，内可滚动，遮罩盖住底栏。
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  title,
  subtitle,
  desktopMaxWidth = 'md:max-w-[440px]',
  fullHeight = false,
  zIndex,
  onClose,
  children
}) => {
  const depth = useContext(SheetDepthContext);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const getViewportHeight = () =>
    typeof window !== 'undefined' ? window.visualViewport?.height ?? window.innerHeight : 700;
  const y = useMotionValue(getViewportHeight() * 0.65);
  const backdropBg = useTransform(y, [0, 360], ['rgba(0, 0, 0, 0.42)', 'rgba(0, 0, 0, 0.02)']);

  const dragRef = useRef<{
    active: boolean;
    fromHandle: boolean;
    startY: number;
    lastY: number;
    lastTime: number;
    vy: number;
  }>({ active: false, fromHandle: false, startY: 0, lastY: 0, lastTime: 0, vy: 0 });

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (prefersReducedMotion()) {
      y.set(0);
      return;
    }
    const controls = animate(y, 0, {
      type: 'spring',
      stiffness: 380,
      damping: 32,
      mass: 0.85
    });
    return () => controls.stop();
  }, [y]);

  const dismiss = useCallback(
    (velocity = 0) => {
      if (closingRef.current) return;
      closingRef.current = true;
      if (prefersReducedMotion()) {
        onClose();
        return;
      }
      const target = Math.max(getViewportHeight() * 0.75, 420);
      animate(y, target, {
        type: 'spring',
        stiffness: 420,
        damping: 36,
        velocity
      });
      window.setTimeout(onClose, 210);
    },
    [onClose, y]
  );

  useModalEffects(true, dismiss);

  const handleTouchStart = (e: React.TouchEvent, fromHandle: boolean) => {
    if (!fromHandle && isFormTarget(e.target)) return;
    const scrollTop = scrollRef.current?.scrollTop ?? 0;
    if (!fromHandle && scrollTop > 2) return;
    y.stop();
    const cy = e.touches[0].clientY;
    dragRef.current = {
      active: true,
      fromHandle,
      startY: cy,
      lastY: cy,
      lastTime: performance.now(),
      vy: 0
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const d = dragRef.current;
    if (!d.active) return;
    const cy = e.touches[0].clientY;
    const dy = cy - d.startY;
    if (!d.fromHandle && (dy < 0 || (scrollRef.current?.scrollTop ?? 0) > 0)) {
      d.active = false;
      y.set(0);
      return;
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    d.vy = ((cy - d.lastY) / dt) * 1000;
    d.lastY = cy;
    d.lastTime = now;

    if (dy >= 0) {
      y.set(dy);
    } else {
      y.set(dy * 0.14);
    }
  };

  const handleTouchEnd = () => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    const curY = y.get();
    if (curY > 88 || (curY > 36 && d.vy > 480)) {
      dismiss(d.vy);
    } else {
      animate(y, 0, {
        type: 'spring',
        stiffness: 420,
        damping: 30,
        mass: 0.85,
        velocity: d.vy
      });
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title || '面板'}
      style={{ backgroundColor: backdropBg, zIndex: zIndex ?? 50 + depth * 10 }}
      className="fixed inset-0 flex items-end md:items-center justify-center md:p-4 overscroll-none"
      onClick={() => dismiss()}
    >
      <motion.div
        style={{ y }}
        className={`w-full ${desktopMaxWidth} ${
          fullHeight
            ? 'h-[calc(100dvh-max(env(safe-area-inset-top,0px),14px)-12px)] md:h-auto md:max-h-[86dvh]'
            : 'max-h-[82dvh]'
        } flex flex-col rounded-t-[24px] md:rounded-[24px] bg-panel-bg border-t border-x md:border border-line shadow-[0_-10px_40px_rgba(0,0,0,0.28)] overflow-hidden will-change-transform`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Grabber Bar & Close Button */}
        <div
          className="relative shrink-0 pt-2.5 pb-2 px-5 select-none touch-none cursor-grab active:cursor-grabbing"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="mx-auto w-10 h-[4px] rounded-full mb-2 bg-line-strong"
          />
          <button
            type="button"
            aria-label="关闭"
            onClick={(e) => {
              e.stopPropagation();
              dismiss();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            className="absolute right-2 top-1.5 w-11 h-11 rounded-full flex items-center justify-center text-text-muted hover:text-text-main active:scale-90 transition"
          >
            <span className="w-8 h-8 rounded-full flex items-center justify-center bg-panel-sub border border-line">
              <IconClose className="w-4 h-4" />
            </span>
          </button>

          {title && (
            <div className="pt-1.5 pb-1">
              <h2
                className={`pr-11 qz-sheet-title ${
                  fullHeight ? 'text-[20px]' : 'text-[17px]'
                } truncate`}
              >
                {title}
              </h2>
              {subtitle && (
                <p className="text-[12px] text-text-muted truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto overscroll-y-contain px-4"
          style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <SheetDepthContext.Provider value={depth + 1}>{children}</SheetDepthContext.Provider>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
};
