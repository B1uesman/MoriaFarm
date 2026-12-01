import type { GameIconName } from './icon-data';

export interface CaveArt {
  icon: GameIconName;
  tone: 'amber' | 'teal';
}

/** Исходные значки и оттенки построек пещеры. */
export const CAVE_ART: Record<string, CaveArt> = {
  tower: { icon: 'tower', tone: 'amber' },
  hall: { icon: 'hall', tone: 'amber' },
  healing: { icon: 'healing', tone: 'amber' },
  round: { icon: 'round', tone: 'amber' },
  smithy: { icon: 'smithy', tone: 'amber' },
  farm: { icon: 'farm', tone: 'amber' },
  water: { icon: 'water', tone: 'teal' },
  goblin: { icon: 'goblin', tone: 'amber' },
  walls: { icon: 'walls', tone: 'amber' },
  mirror: { icon: 'mirror', tone: 'teal' },
  lamps: { icon: 'lamps', tone: 'amber' },
};

/** Значок проекта по умолчанию, если свой не выбран. */
export const PROJECT_ICON_FALLBACK: Record<string, GameIconName> = {
  farm: 'farm',
  smithy: 'smithy',
  barricades: 'walls',
  fortifications: 'walls',
  light: 'lamps',
  custom: 'smithy',
};

export const CAVE_ICON_DEFAULT_SIZE = 190;
export const FARM_ICON_DEFAULT_SIZE = 132;
