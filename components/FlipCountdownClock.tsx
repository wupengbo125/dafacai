'use client';

import { useEffect, useRef, useState } from 'react';

interface FlipUnitCardProps {
  value: string;
  label: string;
  urgent?: boolean;
  done?: boolean;
}

function FlipUnitCard({ value, label, urgent = false, done = false }: FlipUnitCardProps) {
  const [prevValue, setPrevValue] = useState(value);
  const [flipKey, setFlipKey] = useState(0);
  const [flipping, setFlipping] = useState(false);
  const latestRef = useRef(value);

  useEffect(() => {
    if (value === latestRef.current) return;
    const oldVal = latestRef.current;
    latestRef.current = value;
    setPrevValue(oldVal);
    setFlipKey((k) => k + 1);
    setFlipping(true);
    const timer = window.setTimeout(() => {
      setFlipping(false);
      setPrevValue(value);
    }, 460);
    return () => window.clearTimeout(timer);
  }, [value]);

  const isWide = value.length > 2;
  const toneClass = done ? 'is-done' : urgent ? 'is-urgent' : '';

  return (
    <div
      className={`flip-card ${isWide ? 'is-wide' : ''} ${toneClass}`}
      aria-label={`${value}${label}`}
    >
      {/* Static upper half: shows incoming/current value */}
      <div className="flip-half flip-top">
        <span className="flip-digit font-hud tabular-hud">{value}</span>
      </div>

      {/* Static lower half: shows previous value until bottom flap lands */}
      <div className="flip-half flip-bottom">
        <span className="flip-digit font-hud tabular-hud">{flipping ? prevValue : value}</span>
      </div>

      {/* Animated 3D split-flap leaves (remounted per tick via flipKey) */}
      {flipping && (
        <>
          <div key={`t-${flipKey}`} className="flip-leaf flip-leaf-top" aria-hidden="true">
            <span className="flip-digit font-hud tabular-hud">{prevValue}</span>
          </div>
          <div key={`b-${flipKey}`} className="flip-leaf flip-leaf-bottom" aria-hidden="true">
            <span className="flip-digit font-hud tabular-hud">{value}</span>
          </div>
        </>
      )}

      {/* Center mechanical hinge seam + side axle pins */}
      <span className="flip-hinge" aria-hidden="true" />
      <span className="flip-pin flip-pin-l" aria-hidden="true" />
      <span className="flip-pin flip-pin-r" aria-hidden="true" />
    </div>
  );
}

export interface FlipCountdownClockProps {
  secondsLeft: number;
  running: boolean;
  statusText: string;
  isCustomDuration?: boolean;
  isPrepping?: boolean;
  progressRatio?: number;
}

export function FlipCountdownClock({
  secondsLeft,
  running,
  statusText,
  isCustomDuration = false,
  isPrepping = false,
  progressRatio = 0
}: FlipCountdownClockProps) {
  const safeSec = Math.max(0, Math.floor(secondsLeft));
  const mins = String(Math.floor(safeSec / 60)).padStart(2, '0');
  const secs = String(safeSec % 60).padStart(2, '0');
  const isDone = !isPrepping && safeSec === 0;
  const isUrgent = isPrepping || (running && safeSec > 0 && safeSec <= 10);

  return (
    <div className="flip-clock-wrap" title="点击下方调时或双击卡片临时调整本轮时长">
      <div className="flip-clock-stage" role="timer" aria-live="off">
        <FlipUnitCard value={mins} label="分" urgent={isUrgent} done={isDone} />
        <div className={`flip-colon ${running || isPrepping ? 'is-ticking' : ''}`} aria-hidden="true">
          <span />
          <span />
        </div>
        <FlipUnitCard value={secs} label="秒" urgent={isUrgent} done={isDone} />
      </div>

      <div className="flip-clock-meta">
        <span className={`flip-status-dot ${running || isPrepping ? 'is-live' : isDone ? 'is-done' : ''}`} />
        <span className="flip-status-text">
          {statusText}
          {isCustomDuration ? ' · 临时' : ''}
        </span>
      </div>

      {progressRatio > 0 && (
        <div className="flip-progress-track" aria-hidden="true">
          <div
            className="flip-progress-fill"
            style={{ width: `${Math.round(Math.max(0, Math.min(1, progressRatio)) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
