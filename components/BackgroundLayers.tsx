'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

// 全站只有一套布局，皮肤只换颜色变量：背景层不再按皮肤换样式。
export function BackgroundLayers() {
  return <div className="hud-grid" aria-hidden="true" />;
}
