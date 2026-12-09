'use client';

import type { StyleTheme } from '@/lib/host-data';

export function BackgroundLayers({ styleTheme: _styleTheme }: { styleTheme: StyleTheme }) {
  return <div className="hud-grid" aria-hidden="true" />;
}
