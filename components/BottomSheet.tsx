'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useModalEffects } from '@/components/useModalEffects';

interface BottomSheetProps {
  title?: string;
  subtitle?: string;
  desktopMaxWidth?: string;
  fullHeight?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * 统一 iOS 原生底部弹出 Sheet 底座（Framer Motion 真实物理弹簧驱动）：
 * - 120fps GPU 直控下拉跟手 + 带手指初速度的 Q 弹弹簧回弹/收起
 * - 顶部居中横杠（无右上角关闭按钮），任意位置下滑即可收起
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  title,
  subtitle,
  desktopMaxWidth = 'md:max-w-[440px]',
  fullHeight = false,
  onClose,
  children
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const y = useMotionValue(typeof window !== 'undefined' ? window.innerHeight * 0.65 : 500);
  const backdropBg = useTransform(y, [0, 360], ['rgba(0, 0, 0, 0.30)', 'rgba(0, 0, 0, 0.02)']);

  const dragRef = useRef<{
    active: boolean;
    fromHandle: boolean;
    startY: number;
    lastY: number;
    lastTime: number;
    vy: number;
  }>({ active: false, fromHandle: false, startY: 0, lastY: 0, lastTime: 0, vy: 0 });

  useEffect(() => {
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
      const target = Math.max(window.innerHeight * 0.75, 420);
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
      // 向上轻拉阻尼弹性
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

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title || '面板'}
      style={{ backgroundColor: backdropBg }}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4"
      onClick={() => dismiss()}
    >
      <motion.div
        style={{ y }}
        className={`w-full ${desktopMaxWidth} ${
          fullHeight
            ? 'h-[calc(100dvh-max(env(safe-area-inset-top,0px),14px)-12px)] md:h-auto md:max-h-[86dvh]'
            : 'max-h-[82dvh]'
        } flex flex-col rounded-t-[28px] md:rounded-[28px] bg-panel-bg border-t border-x md:border border-line shadow-[0_-10px_40px_rgba(0,0,0,0.16)] overflow-hidden will-change-transform`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Grabber Bar (no close button) */}
        <div
          className="relative shrink-0 pt-2.5 pb-2 px-5 select-none touch-none cursor-grab active:cursor-grabbing"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="mx-auto w-11 h-[5px] rounded-full mb-2"
            style={{ backgroundColor: 'rgba(120, 120, 128, 0.36)' }}
          />

          {title && (
            <div className="pt-2 pb-1">
              <h2
                className={`${
                  fullHeight ? 'text-[24px]' : 'text-[17px]'
                } font-semibold tracking-tight text-text-main truncate`}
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
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
};
