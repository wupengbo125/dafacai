# DESIGN.md — 宿主系统 (Host System HUD)

## 1. Visual Theme & Atmosphere
- **Vibe:** Precision Tactical HUD & Personal Telemetry Terminal ("现实逆袭宿主系统"). High-focus, zero-distraction, mobile-first (`max-width: 460px` centered shell on desktop).
- **Density:** Daily App Balanced (5/10) — structured dark surfaces with clear breathing room and single-focus directive execution.
- **Dual-Theme Architecture:**
  - **Gold HUD (`data-style="gold"` — Default):** Obsidian surfaces paired with warm champagne-gold accents and crisp hairline borders.
  - **Cyber Holo (`data-style="cyber"`):** Deep slate-navy surfaces paired with electric cyan accents and subtle violet secondary highlights.

## 2. Color Palette & Semantic Tokens
Never use pure `#000000`. All surfaces use deep obsidian or slate-navy bases with subtle translucent elevation.

### Gold HUD Theme (`gold`)
- **Canvas Background:** Deep Obsidian (`#07090E`) with subtle radial top halo (`rgba(212, 167, 44, 0.10)`).
- **Card Surface (Elevated):** Carbon Slate (`#0E121B` at 88% opacity, `backdrop-filter: blur(12px)`).
- **Sub-Card Surface:** Charcoal Ink (`#151B28` at 72% opacity).
- **Primary Accent:** Champagne Gold (`#EAB308`) / Bright Highlight (`#FDE047`).
- **Secondary Accent:** Warm Amber Bronze (`#B45309`).
- **Text Primary:** Crisp Alabaster (`#F8FAFC`).
- **Text Secondary:** Cool Silver (`#CBD5E1`).
- **Text Muted:** Slate Gray (`#94A3B8`) — never below 4.5:1 contrast on dark surfaces.

### Cyber Holo Theme (`cyber`)
- **Canvas Background:** Deep Abyssal Navy (`#050914`) with subtle cyan-violet halo (`rgba(6, 182, 212, 0.12)`).
- **Card Surface (Elevated):** Midnight Navy (`#0B1426` at 88% opacity).
- **Sub-Card Surface:** Deep Indigo Slate (`#111F38` at 72% opacity).
- **Primary Accent:** Electric Cyan (`#06B6D4`) / Bright Highlight (`#67E8F9`).
- **Secondary Accent:** Muted Violet (`#8B5CF6`).
- **Text Primary:** Ice White (`#F0F9FF`).
- **Text Secondary:** Pale Sky (`#BAE6FD`).
- **Text Muted:** Muted Cyan Slate (`#7DD3FC`).

### Semantic & Category Tokens (Theme-Aware)
- **Wealth / Project Breakthrough (`wealth`):** `#F59E0B` (Gold) / `#38BDF8` (Cyber)
- **Health / Physical (`health`):** `#10B981` (Emerald)
- **Life / Order (`life`):** `#A78BFA` (Violet)
- **Danger / Delete:** `#FB7185` (Rose)

## 3. Typography & Hierarchy
- **Primary UI Font:** `"Noto Sans SC", system-ui, -apple-system, sans-serif`
- **Numeric / HUD Telemetry Font:** `"Orbitron", ui-monospace, monospace` with `font-variant-numeric: tabular-nums` on all counters, EXP, levels, and percentages.
- **Scale:**
  - Page / Directive Hero Title: `20px` (`text-xl`), `font-bold` / `font-black`, `leading-snug`.
  - Section Headers: `12px`–`13px`, `tracking-[0.14em]`, uppercase HUD tags.
  - Body / Descriptions: `13px`–`14px`, `leading-relaxed`, readable contrast.
  - Micro Labels / Badges: minimum `11px` (`text-[11px]`), avoid unreadable sub-10px text.

## 4. Layout & Navigation Architecture
- **Shell:** Single-column mobile-first container (`max-w-[460px]`, `min-h-[100dvh]`, `px-3.5 pt-3 pb-28`).
- **Top System Bar:** Compact status indicator + app title + theme switcher (`黑金HUD` / `赛博霓虹`) + replay boot ritual (`⚡`) + sound toggle (`🔊`/`🔇`).
- **Bottom Fixed Tab Bar:** 3-tab floating dock (`宿主面板` / `当前指令` / `任务库与等级`) with `padding-bottom: max(12px, env(safe-area-inset-bottom))` for full-screen mobile devices.
- **3 Core Views:**
  1. **Host Panel (`宿主面板`):** Level badge + editable host name + EXP bar → Main Goal Telemetry card (with quick `+step` increment & edit) + Life Order progress bar → 5-Dimension Attribute Allocation panel (`心性 / 学识 / 秩序 / 精力 / 执行`).
  2. **Current Directive (`当前指令`):** Single locked directive hero card with category badge, directive sequence `#001`, bold title, action description, System Analysis callout, reward chips, primary CTA (`确认完成 · 领取奖励`), and secondary refresh action (`请求系统刷新指令`).
  3. **Task Pool & Levels (`任务库与等级`):** Segmented toggle (`任务库管理` / `十阶逆袭等级体系`), collapsible new-task form, 4-category filter pills, scrollable task cards with `锁定` / `删除`, and settings trigger.

## 5. Component Stylings & Motion
- **HUD Frames:** 1px gradient hairline border (`rgba(var(--primary-rgb), 0.38)` to `rgba(255,255,255,0.08)`), subtle chamfered corners (`clip-path` 12px/10px) or crisp `rounded-2xl` inner cards with restrained glow.
- **Buttons:**
  - Primary CTA: High-contrast gradient fill (`var(--primary-bright)` → `var(--primary)`), dark ink text (`#07090E`), `min-h-[44px]`, tactile `active:scale-[0.98]`.
  - Ghost / Secondary: Translucent surface (`rgba(var(--primary-rgb), 0.08)`), 1px border (`rgba(var(--primary-rgb), 0.3)`), `min-h-[36px]`.
- **Modals:** Boot ritual modal, Task Completion reward modal, and Settings modal with `backdrop-blur-md` and smooth pop-in animation (`0.28s cubic-bezier(0.22, 1, 0.36, 1)`).
- **Motion & Performance:**
  - Lightweight CSS ambient grid; optional subtle particle canvas paused when tab is hidden or `prefers-reduced-motion: reduce` is active.
  - All animations strictly respect `@media (prefers-reduced-motion: reduce)`.
