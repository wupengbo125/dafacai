---
name: 宿主系统 (Host System)
colors:
  primary: "#c9a24b"
  primaryBright: "#dfc078"
  secondary: "#8c6d2e"
  background: "#0a0b0e"
  surface: "#111318"
  surfaceSub: "#171a21"
  onSurface: "#f4f5f7"
  onSurfaceSecondary: "#b8c0cc"
  onSurfaceMuted: "#7c8594"
  success: "#34d399"
  danger: "#fb7185"
---

# Design System: 宿主系统 (Host System)

## 1. Visual Theme & Atmosphere
- **Mood:** Precision mechanical watch & disciplined personal telemetry terminal. Quiet dark obsidian or calm daytime Morandi paper surfaces paired with restrained muted accents. No neon glare, no decorative particle canvas, no scanlines.
- **Density & Motion:** Daily App Balanced (`5/10`) with fluid CSS easing (`0.18s–0.24s`). All animations animate only `transform` and `opacity` and obey `prefers-reduced-motion: reduce`.
- **7-Theme Architecture (`html[data-style]` & `body[data-style]`):** 4 dark nighttime themes + 3 light daytime Morandi themes, sharing semantic surface, border, contrast ink, and state tokens.

## 2. Color Palette & Roles
Pure `#000000` and oversaturated purple/blue neon accents are banned.

### Dark Themes (4)
1. **黑金 (`gold` — Default):** Obsidian (`#0A0B0E`), Panel (`#111318`), Sub (`#171A21`), Brushed Gold (`#C9A24B` / `#DFC078`).
2. **青石 (`cyber`):** Deep Slate (`#090D12`), Panel (`#10161E`), Sub (`#161F2A`), Slate Teal (`#4FACB8` / `#82CBD4`).
3. **松烟 (`moss`):** Ink Moss (`#0A0E0C`), Panel (`#111714`), Sub (`#18211C`), Morandi Sage (`#7A9E87` / `#9EBEA9`).
4. **陶土 (`clay`):** Warm Charcoal (`#0F0C0B`), Panel (`#181311`), Sub (`#221B18`), Morandi Terracotta (`#C48470` / `#DAA493`).

### Light Morandi Themes (3)
5. **燕麦 (`oat`):** Oat Paper (`#F4F1EA`), Panel (`#FCFBF8`), Sub (`#ECE7DD`), Roasted Caramel (`#8C6B4A` / `#6F5236`), Ink (`#2A2520`).
6. **雾蓝 (`mist`):** Mist Paper (`#EFF2F5`), Panel (`#FAFBFC`), Sub (`#E4E9EF`), Haze Blue (`#5B7A96` / `#435E77`), Ink (`#1F2933`).
7. **藕灰 (`mauve`):** Mauve Paper (`#F3F0F2`), Panel (`#FBF9FA`), Sub (`#EAE4E8`), Smoked Mauve (`#8A7385` / `#6E5869`), Ink (`#2B242A`).

### Semantic Tokens
- **Borders:** `--border-subtle` (`rgba(255,255,255,0.08)` dark / `rgba(...,0.09)` light) & `--border-strong` (`0.14` dark / `0.17` light).
- **Button Ink (`--btn-ink`):** `#0A0B0E` on dark accents, `#FFFFFF` on light Morandi accents.
- **Functional States:** `--positive` (`#34D399` dark / `#2D7A5C`–`#287A5F` light) & `--negative` (`#FB7185` dark / `#B54D58`–`#B34D5B` light).

## 3. Typography Rules
- **Primary Sans:** `"PingFang SC"`, `"Hiragino Sans GB"`, `"Microsoft YaHei"`, `"Noto Sans SC"`, `system-ui`, `sans-serif`.
- **Telemetry Mono:** `ui-monospace`, `SFMono-Regular`, `Menlo`, `Monaco`, `Consolas`, `monospace` with `font-variant-numeric: tabular-nums` (`tabular-hud`) on all currency amounts, countdown timers, and counters.
- **Scale:**
  - Hero Directive / Modal Titles: `22px` (`text-[22px]`), `font-bold`, `leading-snug`, `tracking-tight`.
  - Section Headings & List Titles: `14px` (`text-sm`), `font-semibold` / `font-bold`.
  - Body & Descriptions: `13px–14px` (`text-[13px]`–`text-sm`), `leading-relaxed`.
  - Metadata / Tags / Timestamps: `11px–12px` (`text-[11px]`–`text-xs`). Sub-11px body/label text is avoided.

## 4. Component Stylings
- **Containers:** Unified `16px` (`rounded-2xl`) outer panel radius and `12px` (`rounded-xl`) inner inset radius. Lists inside panels (`指令池`, `违纪项`, `周月报`) use `1px` horizontal hairline dividers (`divide-y divide-line`) instead of nested bordered cards.
- **Buttons:**
  - Primary CTA (`.btn-hud-primary`): Solid `--primary` fill, `--btn-ink` text, `min-h-[46px]`, `rounded-xl`, crisp hover brighten to `--primary-bright` and `translateY(1px) scale(0.99)` active press. Zero outer neon shadow.
  - Ghost / Secondary (`.btn-hud-ghost`): `--ghost-bg` surface, `1px` `--border-strong` hairline border, `rounded-[10px]`.
- **Icons:** Uniform `1.65px` stroke monochrome inline SVG icons in `components/Icons.tsx` (`IconBolt`, `IconLayers`, `IconClock`, `IconSettings`, `IconVolumeOn`, `IconVolumeOff`, `IconClose`, `IconPlus`, `IconCheck`, `IconRefresh`).
- **Management Mode:** Lists remain clean by default; a single `管理` / `完成` button in the section header toggles inline edit/delete actions and bottom creation inputs.

## 5. Layout Principles
- **Shell:** Mobile-first single column (`max-w-[460px]`, `min-h-[100dvh]`), single outer page scroll (no nested scrollable inner containers).
- **Fixed Top Bar:** Full-width solid `--bg-base` header at `top: 0` with `calc(env(safe-area-inset-top, 0px) + 8px)` top padding so iOS standalone PWAs do not trigger top scroll-edge blur, holding brand title + balance pill + `记账` text button + `⚙` settings.
- **Bottom Dock:** Floating 2-tab navigation (`指令终端` | `系统档案`) with `min-h-[44px]` buttons and `max(12px, env(safe-area-inset-bottom))` clearance.
- **Core Views:**
  1. **Cloud Binding (`AuthScreen`):** Single 20–60 char alphanumeric token login/registration persisted in `localStorage` + long-lived cookie and backed by Cloudflare D1 (`host_accounts`).
  2. **Directive Terminal (`DirectiveTerminal`):** Daily `BootModal` ritual on first open each day; single cohesive hero card merging execution/streak counters in the card header with optional live countdown timer and `确认完成` / `换一条`.
  3. **System Archive (`ArchiveView`):** 3 segmented views — `指令池` (title-first rows with right-aligned `+¥` reward), `违纪项` (default `晚睡`, `刷短视频`, button-only `−¥` deduction), and `周月报` (asymmetric net-balance telemetry block + 2-column income/expense split + per-item summary + editable/revocable ledger rows).

## 6. Anti-Patterns (Banned)
- No emojis in UI labels, buttons, or navigation.
- No pure black (`#000000`) backgrounds or `h-screen` viewport locks.
- No hardcoded dark classes (`bg-black/*`, `border-white/*`, `divide-white/*`, `text-[#0a0b0e]`) in components so light Morandi themes render cleanly.
- No oversaturated purple/blue neon glows, scanline overlays, or continuous particle `<canvas>` loops.
- No mixed chamfered `clip-path` + `rounded-xl` border clashes or card-in-card nesting inside lists.
- No banned 3-column equal stat card grids (`grid-cols-3` metric boxes) or sub-11px UI text.
- Never include the literal string `"执行指令"` in rendered source (reserved CI smoke-test guard).
