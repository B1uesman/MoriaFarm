import type { CavePlacement } from './caveLayout';

export type ResourceKey =
  | 'eggs'
  | 'milk'
  | 'pork'
  | 'goatMeat'
  | 'rabbitMeat'
  | 'hides'
  | 'wool'
  | 'potatoes'
  | 'beets'
  | 'carrots'
  | 'mushrooms';

export type FarmKind =
  | 'pigs'
  | 'goats'
  | 'rabbits'
  | 'chickens'
  | 'potatoes'
  | 'beets'
  | 'carrots'
  | 'mushrooms';

export type ProjectCategory =
  | 'farm'
  | 'smithy'
  | 'barricades'
  | 'fortifications'
  | 'light'
  | 'custom';

/** Значок постройки: пресет из библиотеки или загруженное изображение (data URL). */
export interface IconConfig {
  kind: 'preset' | 'custom';
  value: string;
  /** Высота значка в мировых единицах сцены. */
  size: number;
  /** Поворот значка в градусах, от -180 до 180. Отсутствует — значок не повёрнут. */
  rotation?: number;
}

export interface FarmElement {
  id: string;
  kind: FarmKind;
  title: string;
  count: number;
  countLabel: string;
  unitLabel: string;
  outputPerDay: Partial<Record<ResourceKey, number>>;
  note?: string;
  darkness?: boolean;
  area: { x: number; y: number; w: number; h: number };
}

export interface Project {
  id: string;
  title: string;
  description: string;
  category: ProjectCategory;
  steps: number;
  currentStep: number;
  costPerStep: number;
  custom?: boolean;
  anchor?: { x: number; y: number };
  /** Свой значок проекта на карте пещеры. */
  icon?: IconConfig;
}

export interface CaveStat {
  label: string;
  value: string;
}

export interface CaveObject {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  rune: string;
  x: number;
  y: number;
  projectId?: string;
  stats?: CaveStat[];
  farmEntry?: boolean;
}

export interface BarnLogEntry {
  id: string;
  day: number;
  week: number;
  label: string;
  items: Partial<Record<ResourceKey, number>>;
}

export interface GameData {
  treasures: number;
  day: number;
  week: number;
  barn: Record<ResourceKey, number>;
  barnLog: BarnLogEntry[];
  farm: FarmElement[];
  projects: Project[];
  cave: CaveObject[];
  /** Расположение построек на картине пещеры и их закрепление. */
  caveLayout: Record<string, CavePlacement>;
  /** Переопределённые значки построек пещеры. */
  caveIcons: Record<string, IconConfig>;
  peasants: number;
}

export type Screen = 'cave' | 'farm';

export type Selection =
  | { type: 'cave'; id: string }
  | { type: 'farm'; id: string }
  | { type: 'project'; id: string }
  | null;

export type SyncStatus = 'local' | 'loading' | 'saving' | 'saved' | 'offline' | 'conflict';

export type Quality = 'high' | 'medium' | 'low';

export type ToastTone = 'info' | 'success' | 'warn' | 'error';

export interface ToastMsg {
  id: number;
  text: string;
  tone: ToastTone;
}

export interface ProjectInput {
  title: string;
  description: string;
  steps: number;
  costPerStep: number;
  category: ProjectCategory;
  /** Устарело: позиция значка задаётся перетаскиванием, а не привязкой к фону. */
  anchorX?: number;
  anchorY?: number;
  icon?: IconConfig;
}
