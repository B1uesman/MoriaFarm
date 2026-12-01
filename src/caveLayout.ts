export interface CavePlacement {
  /** Мировые координаты сцены, в пикселях viewBox. */
  x: number;
  y: number;
  /** Закреплённый объект нельзя сдвинуть мышью. */
  pinned?: boolean;
}

/**
 * Стартовая раскладка построек на картине пещеры. Координаты подобраны
 * по террасам фона: нижняя полка, левые уступы, правый мост.
 */
export const DEFAULT_CAVE_LAYOUT: Record<string, CavePlacement> = {
  tower: { x: 700, y: 520 },
  hall: { x: 80, y: 1120 },
  healing: { x: -280, y: 900 },
  round: { x: 600, y: 1250 },
  smithy: { x: 980, y: 1140 },
  farm: { x: -60, y: 1520 },
  water: { x: 760, y: 1540 },
  goblin: { x: 1620, y: 980 },
  walls: { x: -540, y: 1280 },
  mirror: { x: 1320, y: 700 },
  lamps: { x: 180, y: 1400 },
};

/**
 * Границы мира. Значки не привязаны к террасам и плоскостям фона: их можно
 * ставить в любой точке картины. Ограничение лишь не даёт утащить значок
 * далеко за пределы живописного полотна, чтобы его нельзя было потерять.
 * Вокруг картины оставлен запас примерно в 10% — у краёв есть место, чтобы
 * поставить значок, не прижимая его к самой кромке.
 */
export const CAVE_LAYOUT_BOUNDS = {
  minX: -3080,
  maxX: 3080,
  minY: -1650,
  maxY: 3080,
};

export function clampPlacement(placement: CavePlacement): CavePlacement {
  const x = Number.isFinite(placement.x) ? placement.x : 0;
  const y = Number.isFinite(placement.y) ? placement.y : 0;
  return {
    x: Math.min(CAVE_LAYOUT_BOUNDS.maxX, Math.max(CAVE_LAYOUT_BOUNDS.minX, Math.round(x))),
    y: Math.min(CAVE_LAYOUT_BOUNDS.maxY, Math.max(CAVE_LAYOUT_BOUNDS.minY, Math.round(y))),
    pinned: placement.pinned,
  };
}

export function defaultCaveLayout(): Record<string, CavePlacement> {
  return Object.fromEntries(
    Object.entries(DEFAULT_CAVE_LAYOUT).map(([id, placement]) => [id, { ...placement }]),
  );
}

/** Сливает сохранённую раскладку с дефолтной, отбрасывая мусор. */
export function normalizeCaveLayout(raw: unknown): Record<string, CavePlacement> {
  const layout = defaultCaveLayout();
  if (!raw || typeof raw !== 'object') return layout;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const source = value as Partial<CavePlacement>;
    const fallback = layout[id] ?? { x: 0, y: 0 };
    const x = typeof source.x === 'number' && Number.isFinite(source.x) ? source.x : fallback.x;
    const y = typeof source.y === 'number' && Number.isFinite(source.y) ? source.y : fallback.y;
    layout[id] = clampPlacement({ x, y, pinned: source.pinned === true });
  }
  return layout;
}
