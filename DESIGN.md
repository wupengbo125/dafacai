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
  success: "#34a87d"
  danger: "#fb7185"
---

# Design System: 宿主系统 (Host System)

## 1. Visual Theme & Atmosphere
- **Mood:** Precision mechanical watch & disciplined personal telemetry terminal. Quiet, dark obsidian surfaces anchored by restrained brushed champagne gold (`#c9a24b`) or deep slate teal (`#4facb8`). No neon glare, no decorative particle canvas, no scanlines.
- **Density & Motion:** Daily App Balanced (`5/10`) with fluid CSS easing (`0.18s–0.24s`). All animations animate only `transform` and `opacity` and obey `prefers-reduced-motion: reduce`.
- **Theme Switch:** Two curated dark themes (`gold` default: Brushed Gold on Obsidian; `cyber`: Slate Teal on Deep Slate) controlled via `body[data-style]`.

## 2. Color Palette & Roles
Pure `#000000` and oversaturated purple/blue neon accents are banned.

### Primary Foundation (Gold Default / Slate Teal Alt)
- **Obsidian Base** (`#0a0b0e` / alt `#090d12`) — Root HTML, body, and fixed top bar solid background (`--bg-base`).
- **Carbon Slate Panel** (`#111318` / alt `#10161e`) — Primary card and dock fill (`--panel-bg`), framed by `1px solid rgba(255, 255, 255, 0.08)`.
- **Recessed Surface** (`#171a21` / alt `#161f2a`) — Secondary inset container fill (`--panel-sub-bg`).

### Accent & Interactive
- **Brushed Champagne Gold** (`#c9a24b` / alt Slate Teal `#4facb8`) — Single primary accent for active CTAs, active tabs, and focus borders (`--primary`).
- **Warm Gold Highlight** (`#dfc078` / alt Pale Teal `#82cbd4`) — Emphasized numeric readouts, active labels, and button hover state (`--primary-bright`).
- **Deep Bronze** (`#8c6d2e` / alt Muted Slate `#3a7a8c`) — Supporting gradient/tonal anchor (`--secondary`).

### Typography & Text Hierarchy
- **Alabaster Ink** (`#f4f5f7` / alt `#f1f5f8`) — Primary headings, task titles, and body copy (`--text-main`).
- **Cool Silver** (`#b8c0cc` / alt `#aec1d1`) — Descriptions, inactive tabs, secondary labels (`--text-sub`).
- **Slate Muted** (`#7c8594` / alt `#6f8599`) — Timestamps, counters, helper captions (`--text-muted`).

### Functional States
- **Emerald Green** (`#34a87d` / Tailwind `emerald-300`/`400`) — Completed directives, positive ledger income, active streak, synced status.
- **Muted Rose** (`#fb7185` / Tailwind `rose-300`/`400`) — Mistake deductions, negative net balance, delete/revoke actions.

## 3. Typography Rules
- **Primary Sans:** `"PingFang SC"`, `"Hiragino Sans GB"`, `"Microsoft YaHei"`, `"Noto Sans SC"`, `system-ui`, `sans-serif`.
- **Telemetry Mono:** `ui-monospace`, `SFMono-Regular`, `Menlo`, `Monaco`, `Consolas`, `monospace` with `font-variant-numeric: tabular-nums` (`tabular-hud`) on all currency amounts, countdown timers, and counters.
- **Scale:**
  - Hero Directive / Modal Titles: `22px` (`text-[22px]`), `font-bold`, `leading-snug`, `tracking-tight`.
  - Section Headings & List Titles: `14px` (`text-sm`), `font-semibold` / `font-bold`.
  - Body & Descriptions: `13px–14px` (`text-[13px]`–`text-sm`), `leading-relaxed`.
  - Metadata / Tags / Timestamps: `11px–12px` (`text-[11px]`–`text-xs`). Sub-11px body/label text is avoided.

## 4. Component Stylings
- **Containers:** Unified `16px` (`rounded-2xl`) outer panel radius and `12px` (`rounded-xl`) inner inset radius. Lists inside panels (`指令池`, `违纪项`, `周月报`) use `1px` horizontal hairline dividers (`divide-y divide-white/[0.07]`) instead of nested bordered cards.
- **Buttons:**
  - Primary CTA (`.btn-hud-primary`): Solid `--primary` fill, `#0a0b0e` text, `min-h-[46px]`, `rounded-xl`, crisp hover brighten to `--primary-bright` and `translateY(1px) scale(0.99)` active press. Zero outer neon shadow.
  - Ghost / Secondary (`.btn-hud-ghost`): `rgba(255, 255, 255, 0.04)` surface, `1px` `rgba(255, 255, 255, 0.12)` hairline border, `rounded-[10px]`.
- **Icons:** Uniform `1.65px` stroke monochrome inline SVG icons in `components/Icons.tsx` (`IconBolt`, `IconLayers`, `IconClock`, `IconPlusMinus`, `IconSettings`, `IconVolumeOn`, `IconVolumeOff`, `IconClose`, `IconPlus`, `IconCheck`, `IconRefresh`).
- **Management Mode:** Lists remain clean by default; a single `管理` / `完成` button in the section header toggles inline edit/delete actions and bottom creation inputs.

## 5. Layout Principles
- **Shell:** Mobile-first single column (`max-w-[460px]`, `min-h-[100dvh]`), single outer page scroll (no nested scrollable inner containers).
- **Fixed Top Bar:** Full-width solid `--bg-base` header at `top: 0` with `calc(env(safe-area-inset-top, 0px) + 8px)` top padding so iOS standalone PWAs do not trigger top scroll-edge blur, holding brand title + balance pill + `±` quick ledger + `⚙` settings (`w-10 h-10` touch targets).
- **Bottom Dock:** Floating 2-tab navigation (`指令终端` | `系统档案`) with `min-h-[44px]` buttons and `max(12px, env(safe-area-inset-bottom))` clearance.
- **Core Views:**
  1. **Cloud Binding (`AuthScreen`):** Single 20–60 char alphanumeric token login/registration persisted in `localStorage` + long-lived cookie and backed by Cloudflare D1 (`host_accounts`).
  2. **Directive Terminal (`DirectiveTerminal`):** Daily `BootModal` ritual on first open each day; single time-slot directive hero card with optional live countdown timer and `确认完成` / `换一条`.
  3. **System Archive (`ArchiveView`):** 3 segmented views — `指令池` (custom tasks), `违纪项` (default `晚睡`, `刷短视频`, button-only deduction), and `周月报` (asymmetric net-balance telemetry block + 2-column income/expense split + per-item summary + editable/revocable ledger rows).

## 6. Anti-Patterns (Banned)
- No emojis in UI labels, buttons, or navigation.
- No pure black (`#000000`) backgrounds or `h-screen` viewport locks.
- No oversaturated purple/blue neon glows, scanline overlays, or continuous particle `<canvas>` loops.
- No mixed chamfered `clip-path` + `rounded-xl` border clashes or card-in-card nesting inside lists.
- No banned 3-column equal stat card grids (`grid-cols-3` metric boxes) or sub-11px UI text.
- Never include the literal string `"执行指令"` in rendered source (reserved CI smoke-test guard).
