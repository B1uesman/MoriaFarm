#!/usr/bin/env python3
"""Готовит живописный фон пещеры из карандашного разреза trimcave.jpg.

Конвейер:
  1. апскейл до 2048x1536 (Lanczos) + лёгкая резкость;
  2. силуэт острова из штрихов рисунка (заливка снаружи + сглаживание);
  3. grayscale -> трёхцветный ramp (глубокий бирюзовый / мох / тёплый пергамент);
  4. региональные заливки внутри силуэта: янтарь у башни, бирюза на воде, мох на зелени;
  5. тёмная скала и текстура вокруг острова, лёгкая текстура камня внутри;
  6. вигнетка, зерно, тёмные полосы сверху и снизу;
  7. экспорт WebP.

Запуск: python3 scripts/make-backdrop.py
Отладка: DEBUG_MASK=1 python3 scripts/make-backdrop.py
"""

from __future__ import annotations

import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = os.path.join(os.path.dirname(__file__), '..', 'trimcave.jpg')
OUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'backdrops')
OUT = os.path.join(OUT_DIR, 'cave-painted.webp')
W, H = 2048, 1536


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ellipse(cx: float, cy: float, rx: float, ry: float, soft: float) -> np.ndarray:
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx / W - cx) / rx
    ny = (yy / H - cy) / ry
    d = np.sqrt(nx * nx + ny * ny)
    return 1.0 - smoothstep(1.0 - soft, 1.0, d)


def mix(base: np.ndarray, color: tuple[float, float, float], mask: np.ndarray, amount: float) -> np.ndarray:
    a = (mask * amount)[..., None]
    tint = np.array(color, dtype=np.float32)
    return base * (1.0 - a) + tint * a


def screen(base: np.ndarray, color: tuple[float, float, float], mask: np.ndarray, amount: float) -> np.ndarray:
    a = (mask * amount)[..., None]
    tint = np.array(color, dtype=np.float32)
    return 1.0 - (1.0 - base) * (1.0 - tint * a)


def fractal_noise(seed: int, octaves: int = 5) -> np.ndarray:
    rng = np.random.default_rng(seed)
    acc = np.zeros((H, W), dtype=np.float32)
    amp = 1.0
    total = 0.0
    for octave in range(octaves):
        size = 4 * (2 ** octave)
        small = rng.random((max(2, size), max(2, size))).astype(np.float32)
        layer = np.asarray(
            Image.fromarray((small * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC),
            dtype=np.float32,
        ) / 255.0
        acc += layer * amp
        total += amp
        amp *= 0.55
    acc /= total
    return acc


def island_silhouette(source: Image.Image) -> np.ndarray:
    """Силуэт острова: снаружи заливаем фон, всё незалитое считаем островом."""
    small_w, small_h = 512, 384
    gray = np.asarray(source.resize((small_w, small_h), Image.LANCZOS).convert('L'), dtype=np.float32) / 255.0

    # Уровень «бумаги» оцениваем по внешнему кольцу кадра.
    border = np.concatenate([gray[:8, :].ravel(), gray[-8:, :].ravel(), gray[:, :8].ravel(), gray[:, -8:].ravel()])
    paper = float(np.percentile(border, 80))
    ink = np.clip((paper - 0.05 - gray) / 0.30, 0.0, 1.0)
    mask = Image.fromarray(((ink > 0.18) * 255).astype(np.uint8))

    # Заливаем внешний фон со всех углов: линии острова образуют замкнутый контур.
    filled = mask.copy()
    for seed in [(0, 0), (small_w - 1, 0), (0, small_h - 1), (small_w - 1, small_h - 1)]:
        if filled.getpixel(seed) == 0:
            ImageDraw.floodfill(filled, seed, 128)
    arr = np.asarray(filled)
    exterior = arr == 128

    if exterior.mean() < 0.05:
        # Страховка: контур не замкнулся, берём крупные тёмные массы.
        island = (ink > 0.22).astype(np.uint8) * 255
    else:
        island = (~exterior).astype(np.uint8) * 255

    island_img = Image.fromarray(island)
    # Закрываем разрывы и дыры, затем смягчаем край.
    island_img = island_img.filter(ImageFilter.MaxFilter(5))
    island_img = island_img.filter(ImageFilter.MinFilter(3))
    island_img = island_img.filter(ImageFilter.GaussianBlur(3))
    island = np.asarray(island_img.resize((W, H), Image.BICUBIC), dtype=np.float32) / 255.0
    return smoothstep(0.25, 0.75, island)


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)

    source = Image.open(SRC).convert('RGB')
    source = source.resize((W, H), Image.LANCZOS)
    source = source.filter(ImageFilter.UnsharpMask(radius=2.2, percent=58, threshold=2))

    island = island_silhouette(source)
    if os.environ.get('DEBUG_MASK'):
        Image.fromarray((island * 255).astype(np.uint8)).save(os.path.join(OUT_DIR, '_mask-debug.png'))

    rgb = np.asarray(source, dtype=np.float32) / 255.0
    lum = rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114

    lo, hi = np.percentile(lum, 1.0), np.percentile(lum, 99.0)
    level = np.clip((lum - lo) / max(1e-6, hi - lo), 0.0, 1.0)

    # Трёхцветный ramp: тени уходят в тёмно-бирюзовый камень, света — в тёплый пергамент.
    stops = np.array([0.0, 0.30, 0.58, 0.82, 1.0], dtype=np.float32)
    shadows = np.array([0.020, 0.074, 0.078], dtype=np.float32)
    mid_low = np.array([0.066, 0.137, 0.125], dtype=np.float32)
    mid = np.array([0.165, 0.220, 0.176], dtype=np.float32)
    mid_high = np.array([0.430, 0.360, 0.243], dtype=np.float32)
    highlights = np.array([0.855, 0.760, 0.588], dtype=np.float32)
    palette = np.stack([shadows, mid_low, mid, mid_high, highlights])

    out = np.zeros_like(rgb)
    for channel in range(3):
        out[..., channel] = np.interp(level, stops, palette[:, channel])

    # Региональные заливки строго внутри острова, чтобы не подсвечивать «небо».
    amber = ellipse(0.63, 0.44, 0.20, 0.26, 0.85) * island
    teal = ellipse(0.50, 0.86, 0.34, 0.20, 0.90) * island
    moss = ellipse(0.79, 0.55, 0.17, 0.22, 0.85) * island
    cool = ellipse(0.31, 0.68, 0.19, 0.24, 0.90) * island
    hall = ellipse(0.49, 0.60, 0.13, 0.12, 0.90) * island

    out = screen(out, (1.0, 0.62, 0.22), amber, 0.28)
    out = mix(out, (0.09, 0.50, 0.46), teal, 0.26)
    out = screen(out, (0.40, 0.56, 0.26), moss, 0.22)
    out = mix(out, (0.05, 0.17, 0.21), cool, 0.20)
    out = screen(out, (0.92, 0.68, 0.32), hall, 0.12)

    # Остров и окружающая скала.
    rock = fractal_noise(seed=11)
    rock = 0.72 + rock * 0.55
    cave_tint = np.array([0.030, 0.076, 0.078], dtype=np.float32)
    cave = 1.0 - island

    # Внутри острова оставляем рисунок, лишь чуть приглушая бумагу.
    out = out * (0.86 + 0.14 * island[..., None])
    # Снаружи — тёмная скала с собственной текстурой.
    dark = (out * 0.10 + cave_tint * 0.85) * rock[..., None]
    out = out * island[..., None] + dark * cave[..., None]
    out = mix(out, tuple(cave_tint), cave, 0.35)

    # Дальние огни в темноте: пара тёплых и бирюзовых пятен.
    out = screen(out, (0.95, 0.52, 0.16), ellipse(0.13, 0.30, 0.10, 0.10, 0.95) * cave, 0.30)
    out = screen(out, (0.10, 0.55, 0.55), ellipse(0.88, 0.24, 0.09, 0.10, 0.95) * cave, 0.22)

    # Текстура камня и на самом острове, чтобы не было «бумаги».
    detail = fractal_noise(seed=23, octaves=6)
    out *= (0.94 + detail[..., None] * 0.12)

    # Тёмные полосы сверху (свод) и снизу (передний план).
    yy = np.mgrid[0:H, 0:W][0].astype(np.float32) / H
    top_band = 1.0 - smoothstep(0.0, 0.11, yy)
    bottom_band = smoothstep(0.88, 1.0, yy)
    out *= (1.0 - top_band * 0.62)[..., None]
    out *= (1.0 - bottom_band * 0.5)[..., None]

    # Вигнетка.
    yy2, xx2 = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx2 / W - 0.5) / 0.62
    ny = (yy2 / H - 0.5) / 0.62
    vignette = np.clip(1.0 - 0.58 * (nx * nx + ny * ny), 0.14, 1.0)
    out *= vignette[..., None]

    # Тёплый световой акцент у башни и общий контраст.
    out = screen(out, (1.0, 0.72, 0.34), ellipse(0.61, 0.42, 0.13, 0.16, 0.9) * island, 0.18)
    out = np.clip(out, 0.0, 1.0)
    out = np.clip((out - 0.5) * 1.1 + 0.5, 0.0, 1.0)

    # Живописное зерно.
    rng = np.random.default_rng(5)
    grain = rng.normal(0.0, 0.011, (H, W, 1)).astype(np.float32)
    out = np.clip(out + grain, 0.0, 1.0)

    image = Image.fromarray((out * 255.0 + 0.5).astype(np.uint8), mode='RGB')
    image.save(OUT, format='WEBP', quality=84, method=6)
    print(f'saved {os.path.relpath(OUT)}  {image.size[0]}x{image.size[1]}  {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
