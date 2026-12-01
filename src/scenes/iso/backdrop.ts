import cavePainted from '../../assets/backdrops/cave-painted.webp';

export interface BackdropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Изображение пещеры, подготовленное scripts/make-backdrop.py (2048x1536). */
export const CAVE_IMAGE = cavePainted;

/**
 * Мировой прямоугольник фона. Картинка 4:3, поэтому прямоугольник тоже 4:3:
 * так фон не искажается при любом масштабе сцены. Прямоугольник с запасом
 * перекрывает viewBox обеих сцен, чтобы параллакс не открывал пустые края.
 */
export const CAVE_BACKDROP: BackdropRect = { x: -1708, y: -783, width: 3800, height: 2850 };

/** Ферма живёт на нижней террасе той же картины, кадр приближен к переднему плану. */
export const FARM_BACKDROP: BackdropRect = { x: -1408, y: -558, width: 3200, height: 2400 };

/** Точка изображения в долях кадра -> мировые координаты сцены. */
export function backdropPoint(rect: BackdropRect, fx: number, fy: number): { x: number; y: number } {
  return { x: rect.x + fx * rect.width, y: rect.y + fy * rect.height };
}
