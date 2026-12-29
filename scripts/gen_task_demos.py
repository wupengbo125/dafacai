#!/usr/bin/env python3
"""
Generate rough hand-drawn black-line stick-figure looping animated WebP demos
on a crisp pure white (#FFFFFF) background with comedic gritting-teeth expressions.
"""
from __future__ import annotations

import math
import os
import random
from pathlib import Path

import cairo
from PIL import Image

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "task-demos"
PREVIEW_DIR = Path("/tmp/dafacai-demo-previews")

W, H = 320, 200
SS = 2  # 2x supersampling for crisp anti-aliased ink
RW, RH = W * SS, H * SS
INK = (0.09, 0.09, 0.09)
SWEAT = (0.18, 0.52, 0.92)
BLUSH = (0.95, 0.45, 0.45)


def make_surface() -> tuple[cairo.ImageSurface, cairo.Context]:
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, RW, RH)
    ctx = cairo.Context(surf)
    ctx.scale(SS, SS)
    ctx.set_source_rgb(1.0, 1.0, 1.0)
    ctx.paint()
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    return surf, ctx


def surf_to_pil(surf: cairo.ImageSurface) -> Image.Image:
    buf = bytes(surf.get_data())
    img = Image.frombuffer("RGBA", (RW, RH), buf, "raw", "BGRA", 0, 1).convert("RGB")
    return img.resize((W, H), Image.Resampling.LANCZOS)


def wobble_line(
    ctx: cairo.Context,
    x1: float,
    y1: float,
    x2: float,
    y2: float,
    rng: random.Random,
    width: float = 4.2,
    amp: float = 1.4,
    segments: int = 3,
    color: tuple[float, float, float] = INK,
) -> None:
    ctx.set_source_rgb(*color)
    ctx.set_line_width(width)
    ctx.move_to(x1 + rng.uniform(-amp * 0.4, amp * 0.4), y1 + rng.uniform(-amp * 0.4, amp * 0.4))
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy) + 1e-6
    nx, ny = -dy / length, dx / length
    for i in range(1, segments):
        t = i / segments
        off = rng.uniform(-amp, amp)
        ctx.line_to(x1 + dx * t + nx * off, y1 + dy * t + ny * off)
    ctx.line_to(x2 + rng.uniform(-amp * 0.4, amp * 0.4), y2 + rng.uniform(-amp * 0.4, amp * 0.4))
    ctx.stroke()


def wobble_circle(
    ctx: cairo.Context,
    cx: float,
    cy: float,
    r: float,
    rng: random.Random,
    width: float = 4.0,
    amp: float = 1.1,
    fill_white: bool = True,
) -> None:
    pts = []
    n = 18
    for i in range(n):
        ang = (2 * math.pi * i) / n
        rr = r + rng.uniform(-amp, amp)
        pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
    ctx.new_path()
    ctx.move_to(*pts[0])
    for x, y in pts[1:]:
        ctx.line_to(x, y)
    ctx.close_path()
    if fill_white:
        ctx.set_source_rgb(1.0, 1.0, 1.0)
        ctx.fill_preserve()
    ctx.set_source_rgb(*INK)
    ctx.set_line_width(width)
    ctx.stroke()


def draw_ground(ctx: cairo.Context, y: float, rng: random.Random, x1: float = 46, x2: float = 274) -> None:
    wobble_line(ctx, x1, y, x2, y, rng, width=2.4, amp=0.9, segments=5, color=(0.55, 0.55, 0.55))


def draw_grit_face(
    ctx: cairo.Context,
    cx: float,
    cy: float,
    r: float,
    rng: random.Random,
    strain: float = 1.0,
    angle: float = 0.0,
    happy: bool = False,
) -> None:
    """Cute rough stick-figure face: squeezed eyes + clenched gritting teeth rectangle!"""
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle)

    # Eyes
    ctx.set_source_rgb(*INK)
    ctx.set_line_width(2.4)
    eye_y = -r * 0.16
    eye_dx = r * 0.36
    if happy:
        # Happy curved eyes ^ ^
        for s in (-1, 1):
            ex = s * eye_dx
            ctx.move_to(ex - 4, eye_y + 1.5)
            ctx.line_to(ex, eye_y - 2.5)
            ctx.line_to(ex + 4, eye_y + 1.5)
            ctx.stroke()
    elif strain > 0.55:
        # Squeezed > < eyes for maximum comedic effort
        # Left eye: >
        ctx.move_to(-eye_dx - 3.5, eye_y - 3.2)
        ctx.line_to(-eye_dx + 2.5, eye_y)
        ctx.line_to(-eye_dx - 3.5, eye_y + 3.2)
        ctx.stroke()
        # Right eye: <
        ctx.move_to(eye_dx + 3.5, eye_y - 3.2)
        ctx.line_to(eye_dx - 2.5, eye_y)
        ctx.line_to(eye_dx + 3.5, eye_y + 3.2)
        ctx.stroke()
    else:
        # Determined dot eyes with angled brows
        for s in (-1, 1):
            ex = s * eye_dx
            ctx.arc(ex, eye_y, 2.0, 0, 2 * math.pi)
            ctx.fill()
            ctx.move_to(ex - 3.5 * s, eye_y - 5.5)
            ctx.line_to(ex + 3.0 * s, eye_y - 3.5)
            ctx.stroke()

    # Tiny blush ticks when straining
    if strain > 0.45:
        ctx.set_source_rgb(*BLUSH)
        ctx.set_line_width(1.6)
        for s in (-1, 1):
            bx = s * r * 0.58
            by = r * 0.14
            ctx.move_to(bx - 2.5, by - 1.2)
            ctx.line_to(bx + 2.5, by + 1.2)
            ctx.stroke()

    # Mouth: iconic gritted teeth box 😬
    mw = r * (0.82 if strain > 0.4 else 0.68)
    mh = r * (0.34 if strain > 0.4 else 0.26)
    mx = -mw / 2 + rng.uniform(-0.4, 0.4)
    my = r * 0.22 + rng.uniform(-0.4, 0.4)
    ctx.new_path()
    ctx.rectangle(mx, my, mw, mh)
    ctx.set_source_rgb(1.0, 1.0, 1.0)
    ctx.fill_preserve()
    ctx.set_source_rgb(*INK)
    ctx.set_line_width(2.0)
    ctx.stroke()
    # Horizontal clench line + vertical tooth separators
    ctx.set_line_width(1.4)
    ctx.move_to(mx, my + mh * 0.5)
    ctx.line_to(mx + mw, my + mh * 0.5)
    for k in (1, 2, 3):
        tx = mx + (mw * k) / 4.0
        ctx.move_to(tx, my)
        ctx.line_to(tx, my + mh)
    ctx.stroke()

    ctx.restore()


def draw_sweat(ctx: cairo.Context, x: float, y: float, scale: float = 1.0) -> None:
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.new_path()
    ctx.move_to(0, -7)
    ctx.curve_to(4.5, -1, 5.0, 5.0, 0, 6.0)
    ctx.curve_to(-5.0, 5.0, -4.5, -1, 0, -7)
    ctx.close_path()
    ctx.set_source_rgb(*SWEAT)
    ctx.fill_preserve()
    ctx.set_source_rgb(*INK)
    ctx.set_line_width(1.4)
    ctx.stroke()
    ctx.restore()


def draw_tremble(ctx: cairo.Context, x: float, y: float, side: int, rng: random.Random) -> None:
    """Small comic (( or )) shake lines."""
    ctx.set_source_rgb(*INK)
    ctx.set_line_width(2.0)
    for idx in (0, 1):
        ox = x + side * (idx * 5.5) + rng.uniform(-0.6, 0.6)
        ctx.move_to(ox, y - 7)
        ctx.curve_to(ox + side * 4.5, y - 2, ox + side * 4.5, y + 2, ox, y + 7)
        ctx.stroke()


def draw_motion_arc(
    ctx: cairo.Context, cx: float, cy: float, r: float, a1: float, a2: float
) -> None:
    ctx.set_source_rgb(0.45, 0.45, 0.45)
    ctx.set_line_width(2.0)
    ctx.new_sub_path()
    ctx.arc(cx, cy, r, a1, a2)
    ctx.stroke()


# ── 1. 臀桥 (Glute Bridge) ─────────────────────────────────────────────
def render_glute_bridge(n_frames: int = 24) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 166.0
    for i in range(n_frames):
        rng = random.Random(100 + (i // 2))
        t = i / n_frames
        # Phase: 0..0.32 lift up, 0.32..0.64 peak hold + shake, 0.64..0.90 lower, 0.90..1.0 rest
        if t < 0.32:
            lift = 0.5 - 0.5 * math.cos(math.pi * (t / 0.32))
            shake = 0.0
        elif t < 0.64:
            lift = 1.0
            shake = math.sin(i * 2.9) * 2.2
        elif t < 0.90:
            lift = 0.5 + 0.5 * math.cos(math.pi * ((t - 0.64) / 0.26))
            shake = 0.0
        else:
            lift = 0.0
            shake = 0.0

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng)

        # Head & shoulder on the left, feet planted on the right
        head_x, head_y = 74.0, ground - 18.0
        shoulder_x, shoulder_y = 102.0, ground - 6.0
        hip_x = 164.0 - lift * 6.0
        hip_y = (ground - 8.0) - lift * 46.0 + shake
        knee_x = 208.0 - lift * 4.0
        knee_y = (ground - 46.0) - lift * 12.0 + shake * 0.4
        foot_x, foot_y = 228.0, ground - 3.0

        # Head (big & cute) + gritting teeth face facing slightly up-right
        wobble_circle(ctx, head_x, head_y, 20.0, rng, width=4.0)
        draw_grit_face(ctx, head_x, head_y, 20.0, rng, strain=0.35 + lift * 0.65, angle=-0.15)

        # Torso (shoulder -> hip)
        wobble_line(ctx, shoulder_x, shoulder_y, hip_x, hip_y, rng, width=4.6)
        # Neck
        wobble_line(ctx, head_x + 16, head_y + 8, shoulder_x, shoulder_y, rng, width=3.8)
        # Arms flat on mat bracing
        wobble_line(ctx, shoulder_x + 2, shoulder_y, shoulder_x + 56, ground - 4, rng, width=3.8)
        # Thigh (hip -> knee) & shin (knee -> foot)
        wobble_line(ctx, hip_x, hip_y, knee_x, knee_y, rng, width=4.6)
        wobble_line(ctx, knee_x, knee_y, foot_x, foot_y, rng, width=4.6)
        # Foot line
        wobble_line(ctx, foot_x, foot_y, foot_x + 15, foot_y, rng, width=4.0, segments=2)

        # Peak hold comedy: tremble marks around hips + sweat drop flying off forehead!
        if lift > 0.72:
            draw_tremble(ctx, hip_x - 8, hip_y - 14, -1, rng)
            draw_tremble(ctx, hip_x + 12, hip_y - 14, 1, rng)
            sweat_p = ((t - 0.32) / 0.32) if 0.32 <= t < 0.64 else 0.1
            draw_sweat(ctx, head_x - 24 - sweat_p * 8, head_y - 16 - math.sin(sweat_p * math.pi) * 10 + sweat_p * 12, 0.95)

        frames.append(surf_to_pil(surf))
    return frames


# ── 2. 站桩 (Zhan Zhuang) ──────────────────────────────────────────────
def render_zhan_zhuang(n_frames: int = 20) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 176.0
    for i in range(n_frames):
        rng = random.Random(200 + (i // 2))
        t = i / n_frames
        breath = math.sin(2 * math.pi * t) * 2.5
        tremble = math.sin(i * 3.1) * 2.0

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng, 80, 240)

        cx = 160.0 + tremble * 0.4
        head_y = 54.0 + breath
        neck_y = 75.0 + breath
        hip_y = 122.0 + breath
        knee_y = 148.0 + breath * 0.4

        # Head + ultra-intense gritting teeth face
        wobble_circle(ctx, cx, head_y, 21.0, rng, width=4.0)
        draw_grit_face(ctx, cx, head_y, 21.0, rng, strain=0.95)

        # Torso
        wobble_line(ctx, cx, neck_y, cx, hip_y, rng, width=4.6)

        # Bent horse-stance legs with shaking knees
        lkx = cx - 26 + tremble
        rkx = cx + 26 - tremble
        wobble_line(ctx, cx, hip_y, lkx, knee_y, rng, width=4.4)
        wobble_line(ctx, lkx, knee_y, cx - 28, ground - 2, rng, width=4.4)
        wobble_line(ctx, cx - 28, ground - 2, cx - 39, ground - 2, rng, width=3.8, segments=2)

        wobble_line(ctx, cx, hip_y, rkx, knee_y, rng, width=4.4)
        wobble_line(ctx, rkx, knee_y, cx + 28, ground - 2, rng, width=4.4)
        wobble_line(ctx, cx + 28, ground - 2, cx + 39, ground - 2, rng, width=3.8, segments=2)

        # Arms hugging an invisible ball in front of chest
        sh_y = neck_y + 10
        wobble_line(ctx, cx, sh_y, cx - 32, sh_y + 14, rng, width=4.0)
        wobble_line(ctx, cx - 32, sh_y + 14, cx - 12, sh_y + 24, rng, width=4.0)
        wobble_line(ctx, cx, sh_y, cx + 32, sh_y + 14, rng, width=4.0)
        wobble_line(ctx, cx + 32, sh_y + 14, cx + 12, sh_y + 24, rng, width=4.0)

        # Tremble marks beside both knees
        draw_tremble(ctx, lkx - 14, knee_y, -1, rng)
        draw_tremble(ctx, rkx + 14, knee_y, 1, rng)

        # Falling sweat drop on right temple
        drop_t = (t * 2.0) % 1.0
        draw_sweat(ctx, cx + 27, head_y - 6 + drop_t * 24, 0.9)

        frames.append(surf_to_pil(surf))
    return frames


# ── 3. 踮脚提踵 (Heel Raise) ───────────────────────────────────────────
def render_heel_raise(n_frames: int = 22) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 176.0
    for i in range(n_frames):
        rng = random.Random(300 + (i // 2))
        t = i / n_frames
        if t < 0.35:
            rise = 0.5 - 0.5 * math.cos(math.pi * (t / 0.35))
        elif t < 0.65:
            rise = 1.0
        else:
            rise = 0.5 + 0.5 * math.cos(math.pi * ((t - 0.65) / 0.35))

        wobble_x = math.sin(i * 3.0) * 1.6 if rise > 0.7 else 0.0
        dy = rise * 20.0

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng, 84, 236)

        cx = 160.0 + wobble_x
        head_y = 52.0 - dy
        neck_y = 73.0 - dy
        hip_y = 122.0 - dy
        ankle_y = ground - 6.0 - dy

        # Head + gritting teeth
        wobble_circle(ctx, cx, head_y, 20.0, rng, width=4.0)
        draw_grit_face(ctx, cx, head_y, 20.0, rng, strain=0.3 + rise * 0.65)

        # Torso
        wobble_line(ctx, cx, neck_y, cx, hip_y, rng, width=4.6)

        # Arms out slightly for balance as heels lift
        arm_spread = 18.0 + rise * 20.0
        arm_drop = 34.0 - rise * 10.0
        wobble_line(ctx, cx, neck_y + 9, cx - arm_spread, neck_y + 9 + arm_drop, rng, width=4.0)
        wobble_line(ctx, cx, neck_y + 9, cx + arm_spread, neck_y + 9 + arm_drop, rng, width=4.0)

        # Legs (slightly angled side-ish stance so tiptoes are crystal clear)
        for sx in (-12.0, 12.0):
            wobble_line(ctx, cx + sx * 0.4, hip_y, cx + sx, ankle_y, rng, width=4.4)
            # Foot: flat when rise=0, arched onto toe when rise=1
            toe_x = cx + sx + 14.0
            toe_y = ground - 2.0
            heel_x = cx + sx - 4.0
            heel_y = ankle_y + 3.0
            wobble_line(ctx, heel_x, heel_y, toe_x, toe_y, rng, width=4.2, segments=2)

        if rise > 0.65:
            draw_tremble(ctx, cx - 28, ankle_y - 12, -1, rng)
            draw_tremble(ctx, cx + 30, ankle_y - 12, 1, rng)
            draw_sweat(ctx, cx + 26, head_y - 10, 0.85)

        frames.append(surf_to_pil(surf))
    return frames


# ── 4. 甩手操 (Arm Swing) ──────────────────────────────────────────────
def render_arm_swing(n_frames: int = 20) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 176.0
    for i in range(n_frames):
        rng = random.Random(400 + (i // 2))
        t = i / n_frames
        swing = math.sin(2 * math.pi * t)  # -1..1
        bounce = abs(swing) * 4.5

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng, 80, 240)

        cx = 160.0
        head_y = 54.0 + bounce
        neck_y = 74.0 + bounce
        hip_y = 124.0 + bounce
        sh_y = neck_y + 8.0

        # Head + joyful goofy gritting-teeth grin
        wobble_circle(ctx, cx, head_y, 20.0, rng, width=4.0)
        draw_grit_face(ctx, cx, head_y, 20.0, rng, strain=0.45, happy=True)

        # Torso & relaxed standing legs
        wobble_line(ctx, cx, neck_y, cx, hip_y, rng, width=4.6)
        wobble_line(ctx, cx, hip_y, cx - 16, ground - 2, rng, width=4.4)
        wobble_line(ctx, cx, hip_y, cx + 16, ground - 2, rng, width=4.4)
        wobble_line(ctx, cx - 16, ground - 2, cx - 26, ground - 2, rng, width=3.8, segments=2)
        wobble_line(ctx, cx + 16, ground - 2, cx + 26, ground - 2, rng, width=3.8, segments=2)

        # Pendular swinging arms (both swinging together forward/up and back/up)
        ang = -0.15 + swing * 1.15  # radians from straight down
        arm_len = 50.0
        for s_off in (-5.0, 5.0):
            ax = cx + s_off
            ex = ax + math.sin(ang) * arm_len
            ey = sh_y + math.cos(ang) * arm_len
            wobble_line(ctx, ax, sh_y, ex, ey, rng, width=4.2)

        # Comic motion arcs following the swing
        if abs(swing) > 0.35:
            if swing > 0:
                draw_motion_arc(ctx, cx, sh_y, 56, 0.1, 0.85)
            else:
                draw_motion_arc(ctx, cx, sh_y, 56, math.pi - 0.85, math.pi - 0.1)

        frames.append(surf_to_pil(surf))
    return frames


# ── 5. 靠墙静蹲 (Wall Sit) ─────────────────────────────────────────────
def render_wall_sit(n_frames: int = 20) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 176.0
    wall_x = 114.0
    for i in range(n_frames):
        rng = random.Random(500 + (i // 2))
        t = i / n_frames
        shake = math.sin(i * 3.4) * 2.2

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng, 84, 240)
        # Wall vertical line
        wobble_line(ctx, wall_x, 26, wall_x, ground, rng, width=3.0, amp=0.8, segments=5, color=(0.5, 0.5, 0.5))

        head_x, head_y = wall_x + 22, 62.0
        sh_x, sh_y = wall_x + 10, 86.0
        hip_x, hip_y = wall_x + 10, 130.0
        knee_x, knee_y = wall_x + 58 + shake, 130.0 + shake * 0.5
        foot_x, foot_y = wall_x + 58, ground - 2.0

        wobble_circle(ctx, head_x, head_y, 19.0, rng, width=4.0)
        draw_grit_face(ctx, head_x, head_y, 19.0, rng, strain=1.0)

        wobble_line(ctx, sh_x, sh_y, hip_x, hip_y, rng, width=4.6)
        wobble_line(ctx, sh_x, sh_y + 4, sh_x + 42, sh_y + 18, rng, width=4.0)
        wobble_line(ctx, hip_x, hip_y, knee_x, knee_y, rng, width=4.6)
        wobble_line(ctx, knee_x, knee_y, foot_x, foot_y, rng, width=4.6)
        wobble_line(ctx, foot_x, foot_y, foot_x + 15, foot_y, rng, width=4.0, segments=2)

        draw_tremble(ctx, knee_x + 14, knee_y + 6, 1, rng)
        drop_t = (t * 2.0) % 1.0
        draw_sweat(ctx, head_x + 25, head_y - 4 + drop_t * 22, 0.9)

        frames.append(surf_to_pil(surf))
    return frames


# ── 6. 深蹲 (Squat) ────────────────────────────────────────────────────
def render_squat(n_frames: int = 22) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 176.0
    for i in range(n_frames):
        rng = random.Random(600 + (i // 2))
        t = i / n_frames
        depth = 0.5 - 0.5 * math.cos(2 * math.pi * t)  # 0 standing -> 1 bottom -> 0
        shake = math.sin(i * 3.1) * 1.5 if depth > 0.7 else 0.0

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng, 78, 242)

        foot_x = 176.0
        hip_x = 166.0 - depth * 32.0
        hip_y = 118.0 + depth * 28.0 + shake
        knee_x = 178.0 + depth * 10.0
        knee_y = 146.0 - depth * 6.0
        sh_x = 166.0 - depth * 12.0
        sh_y = 74.0 + depth * 24.0 + shake
        head_x = sh_x + 4.0
        head_y = sh_y - 21.0

        wobble_circle(ctx, head_x, head_y, 19.0, rng, width=4.0)
        draw_grit_face(ctx, head_x, head_y, 19.0, rng, strain=0.25 + depth * 0.75)

        wobble_line(ctx, sh_x, sh_y, hip_x, hip_y, rng, width=4.6)
        # Arms reach forward for balance as squat deepens
        wobble_line(ctx, sh_x, sh_y + 4, sh_x + 14 + depth * 36, sh_y + 32 - depth * 24, rng, width=4.0)
        wobble_line(ctx, hip_x, hip_y, knee_x, knee_y, rng, width=4.6)
        wobble_line(ctx, knee_x, knee_y, foot_x, ground - 2, rng, width=4.6)
        wobble_line(ctx, foot_x, ground - 2, foot_x + 15, ground - 2, rng, width=4.0, segments=2)

        if depth > 0.7:
            draw_tremble(ctx, hip_x - 16, hip_y, -1, rng)
            draw_sweat(ctx, head_x + 24, head_y - 8, 0.85)

        frames.append(surf_to_pil(surf))
    return frames


# ── 7. 俯卧撑 (Pushup) ─────────────────────────────────────────────────
def render_pushup(n_frames: int = 22) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 166.0
    for i in range(n_frames):
        rng = random.Random(700 + (i // 2))
        t = i / n_frames
        down = 0.5 - 0.5 * math.cos(2 * math.pi * t)
        shake = math.sin(i * 3.2) * 1.8 if down > 0.65 else 0.0

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng, 50, 270)

        toe_x, toe_y = 242.0, ground - 2.0
        hand_x, hand_y = 114.0, ground - 2.0
        sh_x = 116.0
        sh_y = (ground - 46.0) + down * 26.0 + shake
        hip_x = 180.0
        hip_y = (ground - 26.0) + down * 13.0 + shake * 0.5
        head_x = sh_x - 24.0
        head_y = sh_y - 6.0

        # Elbow bends outward/back as chest lowers
        elb_x = hand_x + 12.0 * down
        elb_y = (sh_y + hand_y) * 0.5

        wobble_circle(ctx, head_x, head_y, 18.0, rng, width=4.0)
        draw_grit_face(ctx, head_x, head_y, 18.0, rng, strain=0.4 + down * 0.6)

        wobble_line(ctx, sh_x, sh_y, hip_x, hip_y, rng, width=4.6)
        wobble_line(ctx, hip_x, hip_y, toe_x, toe_y, rng, width=4.6)
        wobble_line(ctx, sh_x, sh_y, elb_x, elb_y, rng, width=4.2)
        wobble_line(ctx, elb_x, elb_y, hand_x, hand_y, rng, width=4.2)

        if down > 0.65:
            draw_tremble(ctx, elb_x + 12, elb_y, 1, rng)
            draw_sweat(ctx, head_x - 22, head_y - 10, 0.85)

        frames.append(surf_to_pil(surf))
    return frames


# ── 8. 开合跳 (Jumping Jack) ───────────────────────────────────────────
def render_jumping_jack(n_frames: int = 16) -> list[Image.Image]:
    frames: list[Image.Image] = []
    ground = 176.0
    for i in range(n_frames):
        rng = random.Random(800 + (i // 2))
        t = i / n_frames
        open_p = 0.5 - 0.5 * math.cos(2 * math.pi * t)
        jump = math.sin(2 * math.pi * t) ** 2 * 14.0

        surf, ctx = make_surface()
        draw_ground(ctx, ground, rng, 78, 242)

        cx = 160.0
        head_y = 54.0 - jump
        neck_y = 74.0 - jump
        hip_y = 122.0 - jump
        sh_y = neck_y + 8.0

        wobble_circle(ctx, cx, head_y, 19.0, rng, width=4.0)
        draw_grit_face(ctx, cx, head_y, 19.0, rng, strain=0.5, happy=True)

        wobble_line(ctx, cx, neck_y, cx, hip_y, rng, width=4.6)

        # Arms: down at sides -> up overhead V
        arm_ang = (1.0 - open_p) * 2.25 + 0.62  # 0.62=wide V up, 2.87=down
        arm_len = 46.0
        for s in (-1, 1):
            ax = cx + s * math.sin(arm_ang) * arm_len
            ay = sh_y - math.cos(arm_ang) * arm_len
            wobble_line(ctx, cx, sh_y, ax, ay, rng, width=4.2)

        # Legs: together -> wide V
        leg_spread = 8.0 + open_p * 30.0
        foot_y = ground - 2.0 - jump
        wobble_line(ctx, cx, hip_y, cx - leg_spread, foot_y, rng, width=4.4)
        wobble_line(ctx, cx, hip_y, cx + leg_spread, foot_y, rng, width=4.4)

        if open_p > 0.6:
            draw_motion_arc(ctx, cx, sh_y, 52, -2.5, -1.9)
            draw_motion_arc(ctx, cx, sh_y, 52, -1.24, -0.64)

        frames.append(surf_to_pil(surf))
    return frames


SPECS = [
    ("glute-bridge", render_glute_bridge, 80),
    ("zhan-zhuang", render_zhan_zhuang, 85),
    ("heel-raise", render_heel_raise, 80),
    ("arm-swing", render_arm_swing, 75),
    ("wall-sit", render_wall_sit, 80),
    ("squat", render_squat, 80),
    ("pushup", render_pushup, 80),
    ("jumping-jack", render_jumping_jack, 75),
]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

    # Save animated WebP + build a single visual contact sheet for verification
    sheet_cols = 4
    sheet_rows = len(SPECS)
    sheet = Image.new("RGB", (W * sheet_cols, H * sheet_rows), (240, 240, 240))

    for row_idx, (slug, fn, duration_ms) in enumerate(SPECS):
        frames = fn()
        out_path = OUT_DIR / f"{slug}.webp"
        frames[0].save(
            out_path,
            format="WEBP",
            save_all=True,
            append_images=frames[1:],
            duration=duration_ms,
            loop=0,
            quality=82,
            method=6,
        )
        size_kb = out_path.stat().st_size / 1024
        print(f"Generated {out_path.name:20s} ({len(frames)} frames, {size_kb:5.1f} KB)")

        # Paste 4 key frames into contact sheet
        sample_idxs = [0, len(frames) // 4, len(frames) // 2, (3 * len(frames)) // 4]
        for col_idx, fi in enumerate(sample_idxs):
            sheet.paste(frames[fi], (col_idx * W, row_idx * H))

    sheet_path = PREVIEW_DIR / "contact_sheet.png"
    sheet.save(sheet_path)
    print(f"Saved preview contact sheet to {sheet_path}")


if __name__ == "__main__":
    main()
