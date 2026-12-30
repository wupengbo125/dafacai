// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.
import { getSkinVisualKey, getThemeOption, getThemeTopBarColor } from './cosmetics';
import type { ResolvedThemeMode, StyleTheme, ThemeMode } from './host-domain';

export function resolveThemeMode(mode: ThemeMode): ResolvedThemeMode {
  if (mode === 'dark' || mode === 'light') return mode;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

export function applyAppearance(mode: ThemeMode, accent: StyleTheme): void {
  if (typeof document === 'undefined') return;
  const resolved = resolveThemeMode(mode);
  document.documentElement.setAttribute('data-mode', resolved);
  const visualKey = getSkinVisualKey(accent);
  const rarity = getThemeOption(accent).rarity || 'common';
  document.documentElement.setAttribute('data-accent', visualKey);
  document.documentElement.setAttribute('data-rarity', rarity);
  document.documentElement.removeAttribute('data-style');
  document.body.setAttribute('data-mode', resolved);
  document.body.setAttribute('data-accent', visualKey);
  document.body.setAttribute('data-rarity', rarity);
  document.body.removeAttribute('data-style');
  const topBarColor = getThemeTopBarColor(accent, resolved);
  document.documentElement.style.backgroundColor = topBarColor;
  document.body.style.backgroundColor = topBarColor;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', topBarColor);
}
