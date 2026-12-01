export const TILE_W = 128;
export const TILE_H = 64;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;
export const ASSET_W = 128;
export const ASSET_H = 256;

/**
 * В исходниках Kenney пол 256×512, ромб занимает нижние ~139 px.
 * После ресайза 50% ромб — 128×64, его центр по Y приходится на 220.75.
 */
export const ASSET_ANCHOR_Y = 220.75;

export interface Point {
  x: number;
  y: number;
}

export function iso(gx: number, gy: number): Point {
  return {
    x: (gx - gy) * HALF_W,
    y: (gx + gy) * HALF_H,
  };
}

/** Обратное преобразование: мировые координаты сцены -> координаты сетки. */
export function fromIso(x: number, y: number): { gx: number; gy: number } {
  return {
    gx: (x / HALF_W + y / HALF_H) / 2,
    gy: (y / HALF_H - x / HALF_W) / 2,
  };
}

export function isoDepth(gx: number, gy: number): number {
  return gx + gy;
}

export function isoHash(gx: number, gy: number, seed = 0): number {
  let h = (gx + 1) * 374761393 + (gy + 1) * 668265263 + (seed + 1) * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function inRect(
  gx: number,
  gy: number,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  return gx >= x && gx < x + w && gy >= y && gy < y + h;
}

export function rectCells(x: number, y: number, w: number, h: number): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let gy = y; gy < y + h; gy += 1) {
    for (let gx = x; gx < x + w; gx += 1) {
      cells.push([gx, gy]);
    }
  }
  return cells;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
