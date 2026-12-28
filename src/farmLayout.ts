import type { FarmElement, FarmKind } from './types';

/** Размер изометрической сетки фермы в клетках. */
export const FARM_GRID_W = 24;
export const FARM_GRID_H = 18;

/** Прямоугольник зоны в координатах сетки (левый верхний угол + размер в клетках). */
export interface FarmArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Минимальные и максимальные размеры зоны в клетках. */
export const FARM_AREA_MIN = 2;
export const FARM_AREA_MAX_W = 8;
export const FARM_AREA_MAX_H = 6;

/** Животные ходят в загоне, растения растут на грядке. */
export const ANIMAL_KINDS: FarmKind[] = ['pigs', 'goats', 'rabbits', 'chickens'];

export function isAnimalKind(kind: FarmKind): boolean {
  return ANIMAL_KINDS.includes(kind);
}

export const FARM_KIND_LABEL: Record<FarmKind, string> = {
  pigs: 'Загон для свиней',
  goats: 'Загон для коз',
  rabbits: 'Клетки для кролей',
  chickens: 'Клетки для кур',
  potatoes: 'Грядка: картофель',
  beets: 'Грядка: свёкла',
  carrots: 'Грядка: морковь',
  mushrooms: 'Грибная делянка',
};

/** Отступы сетки животных от краёв загона (в клетках). */
export const FARM_PEN_PADDING: Record<string, { x: number; top: number; bottom: number }> = {
  pigs: { x: 0.62, top: 0.45, bottom: 1.0 },
  goats: { x: 0.62, top: 0.45, bottom: 1.0 },
  rabbits: { x: 0.5, top: 0.35, bottom: 0.8 },
  chickens: { x: 0.58, top: 0.4, bottom: 1.1 },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Приводит прямоугольник зоны к допустимым границам сетки. */
export function clampFarmArea(area: FarmArea): FarmArea {
  const w = clamp(Math.round(area.w), FARM_AREA_MIN, FARM_AREA_MAX_W);
  const h = clamp(Math.round(area.h), FARM_AREA_MIN, FARM_AREA_MAX_H);
  const x = clamp(Math.round(area.x), 0, Math.max(0, FARM_GRID_W - w));
  const y = clamp(Math.round(area.y), 0, Math.max(0, FARM_GRID_H - h));
  return { x, y, w, h };
}

/** Центр зоны в координатах сетки. */
export function areaCenter(area: FarmArea): { gx: number; gy: number } {
  return { gx: area.x + (area.w - 1) / 2, gy: area.y + (area.h - 1) / 2 };
}

/** Прямоугольники пересекаются? */
function overlaps(a: FarmArea, b: FarmArea): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Ищет свободное место для новой зоны заданного размера. */
export function findFreeArea(
  existing: FarmArea[],
  w: number,
  h: number,
): FarmArea {
  const size = clampFarmArea({ x: 0, y: 0, w, h });
  for (let y = 0; y <= FARM_GRID_H - size.h; y += 1) {
    for (let x = 0; x <= FARM_GRID_W - size.w; x += 1) {
      const candidate = { x, y, w: size.w, h: size.h };
      if (!existing.some((area) => overlaps(area, candidate))) return candidate;
    }
  }
  // Всё занято — ставим в левый верхний угол с обрезкой по границам.
  return clampFarmArea({ x: 0, y: 0, w: size.w, h: size.h });
}

/** Валидирует сохранённую область: старые пиксельные значения заменяются дефолтом. */
export function normalizeFarmArea(raw: unknown, fallback: FarmArea): FarmArea {
  if (!raw || typeof raw !== 'object') return clampFarmArea(fallback);
  const source = raw as Partial<FarmArea>;
  const nums = [source.x, source.y, source.w, source.h];
  if (!nums.every((value) => typeof value === 'number' && Number.isFinite(value))) {
    return clampFarmArea(fallback);
  }
  // Пиксельные координаты прошлой версии не влезают в сетку — отбрасываем их.
  if ((source.w as number) > FARM_GRID_W || (source.h as number) > FARM_GRID_H) {
    return clampFarmArea(fallback);
  }
  return clampFarmArea({
    x: source.x as number,
    y: source.y as number,
    w: source.w as number,
    h: source.h as number,
  });
}

/** Все области элементов фермы. */
export function farmAreas(farm: FarmElement[]): FarmArea[] {
  return farm.map((element) => clampFarmArea(element.area));
}
