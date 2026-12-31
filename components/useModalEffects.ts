'use client';

import { useEffect, useRef } from 'react';

let bodyScrollLockCount = 0;
let savedScrollY = 0;
let prevHtmlOverflow = '';
let prevHtmlOverscroll = '';
let prevBodyOverflow = '';
let prevBodyOverscroll = '';
let prevBodyPosition = '';
let prevBodyTop = '';
let prevBodyLeft = '';
let prevBodyRight = '';
let prevBodyWidth = '';

/**
 * Shared modal/sheet side effects:
 * - Reference-counted viewport scroll lock (prevents background scroll and scrollbar bleed on mobile)
 * - Optional Escape key dismissal on desktop
 */
export function useModalEffects(open: boolean, onClose?: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === 'undefined' || typeof window === 'undefined') return;

    const html = document.documentElement;
    const body = document.body;

    if (bodyScrollLockCount === 0) {
      savedScrollY = window.scrollY;
      prevHtmlOverflow = html.style.overflow;
      prevHtmlOverscroll = html.style.overscrollBehavior;
      prevBodyOverflow = body.style.overflow;
      prevBodyOverscroll = body.style.overscrollBehavior;
      prevBodyPosition = body.style.position;
      prevBodyTop = body.style.top;
      prevBodyLeft = body.style.left;
      prevBodyRight = body.style.right;
      prevBodyWidth = body.style.width;

      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
    }
    bodyScrollLockCount += 1;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseRef.current) {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
      if (bodyScrollLockCount === 0) {
        html.style.overflow = prevHtmlOverflow;
        html.style.overscrollBehavior = prevHtmlOverscroll;
        body.style.overflow = prevBodyOverflow;
        body.style.overscrollBehavior = prevBodyOverscroll;
        body.style.position = prevBodyPosition;
        body.style.top = prevBodyTop;
        body.style.left = prevBodyLeft;
        body.style.right = prevBodyRight;
        body.style.width = prevBodyWidth;
        window.scrollTo(0, savedScrollY);
      }
    };
  }, [open]);
}
