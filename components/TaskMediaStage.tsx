'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { useEffect, useRef, useState } from 'react';
import type { TaskMedia } from '@/lib/host-data';
import { IconLink, IconPlay, IconVolume, IconVolumeOff } from '@/components/Icons';
import { useResolvedMediaUrl } from '@/lib/assets';

export function isBuiltinTaskDemoUrl(url?: string | null): boolean {
  return Boolean(url && url.startsWith('/task-demos/'));
}

interface TaskMediaStageProps {
  media: TaskMedia;
  title: string;
  centered?: boolean;
  size?: 'stage' | 'summary';
  className?: string;
}

function shortLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return '查看链接';
  }
}

export function TaskMediaStage({
  media,
  title,
  centered = false,
  size = 'stage',
  className = ''
}: TaskMediaStageProps) {
  const resolvedUrl = useResolvedMediaUrl(media.url);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    setIsMuted(true);
    setIsPaused(false);
    const el = videoRef.current;
    if (!el || media.kind !== 'video') return;
    el.muted = true;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => setIsPaused(true));
    }
  }, [resolvedUrl, media.kind]);

  if (media.kind === 'link') {
    return (
      <div
        data-no-dbltap
        className={`${centered ? 'flex justify-center' : ''} ${className}`}
      >
        <a
          href={media.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-panel-sub border border-line text-xs text-text-sub hover:text-text-main hover:border-primary/45 transition max-w-full"
        >
          <IconLink className="w-3.5 h-3.5 shrink-0 text-glow" />
          <span className="truncate">{shortLinkLabel(media.url)}</span>
        </a>
      </div>
    );
  }

  if (media.kind === 'video') {
    const togglePlay = () => {
      const el = videoRef.current;
      if (!el) return;
      if (el.paused) {
        const p = el.play();
        setIsPaused(false);
        if (p && typeof p.catch === 'function') {
          p.catch(() => setIsPaused(true));
        }
      } else {
        el.pause();
        setIsPaused(true);
      }
    };

    const toggleMute = (e: React.MouseEvent) => {
      e.stopPropagation();
      const next = !isMuted;
      setIsMuted(next);
      const el = videoRef.current;
      if (el) {
        el.muted = next;
        if (!next && el.paused) {
          el.play().catch(() => {});
          setIsPaused(false);
        }
      }
    };

    return (
      <div
        data-no-dbltap
        onClick={togglePlay}
        className={`relative w-full overflow-hidden rounded-xl border border-line task-media-paper select-none cursor-pointer ${
          centered ? 'max-w-[300px] mx-auto' : ''
        } ${className}`}
      >
        <video
          ref={videoRef}
          src={resolvedUrl ?? undefined}
          autoPlay
          loop
          muted={isMuted}
          playsInline
          preload="metadata"
          controls={false}
          className="task-media-frame w-full h-auto object-contain mx-auto block"
        />
        {isPaused && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/15">
            <span className="w-9 h-9 rounded-full bg-black/50 text-white backdrop-blur-sm flex items-center justify-center">
              <IconPlay className="w-4 h-4 translate-x-[1px]" />
            </span>
          </div>
        )}
        <button
          type="button"
          data-no-dbltap
          aria-label={isMuted ? '开声' : '静音'}
          onClick={toggleMute}
          className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/45 text-white backdrop-blur-sm border border-white/15 flex items-center justify-center active:scale-90 transition"
        >
          {isMuted ? (
            <IconVolumeOff className="w-3.5 h-3.5" />
          ) : (
            <IconVolume className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    );
  }

  const isBuiltinDemo = isBuiltinTaskDemoUrl(media.url);
  const isWideBuiltinDemo = /glute-bridge|pushup/.test(media.url);
  const frameClass = size === 'summary' ? 'task-media-summary' : 'task-media-frame';

  return (
    <div
      data-no-dbltap
      className={`relative w-full overflow-hidden rounded-xl border border-line/70 task-media-paper select-none ${
        centered ? 'max-w-[300px] mx-auto' : ''
      } ${className}`}
    >
      <img
        src={resolvedUrl ?? undefined}
        alt={title}
        loading="eager"
        decoding="async"
        className={`${frameClass} w-full h-auto object-contain mx-auto block ${
          isBuiltinDemo ? `task-demo-ink ${isWideBuiltinDemo ? 'task-demo-wide' : ''} py-1.5 px-2` : 'p-1'
        }`}
      />
    </div>
  );
}
