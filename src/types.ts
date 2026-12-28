import type { CavePlacement } from './caveLayout';

/** Ключ продукта. Список продуктов редактируется, поэтому ключ — строка. */
export type ResourceKey = string;

/** Описание продукта: руна, название и короткая единица измерения. */
export interface ResourceMeta {
  key: ResourceKey;
  label: string;
  rune: string;
  short: string;
}

export type FarmKind =
  | 'pigs'
  | 'goats'
  | 'rabbits'
  | 'chickens'
  | 'potatoes'
  | 'beets'
  | 'carrots'
  | 'mushrooms';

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
  /** Ключ плана летописи, к которому привязан объект (прогресс стройки). */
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

/** Дата по календарю Шира: обычный день (m,d) либо особый (s). */
export interface ShireDate {
  y: number;
  m?: number;
  d?: number;
  /** Ключ особого дня: yule2, yule1, lithe1, lithe2, mid, over. */
  s?: string;
}

export type JournalType = 'note' | 'plan' | 'event';

/** Запись летописи: заметка, проект (план) или событие. */
export interface JournalEntry {
  id: string;
  /** Абсолютный день по календарю Шира. */
  dateAbs: number;
  type: JournalType;
  title: string;
  text: string;
  /** Прогресс проекта, 0..100 (только для type === 'plan'). */
  progress: number;
  /** Стоимость одного шага в сокровищах (только для планов). */
  costPerStep?: number;
  done: boolean;
  created: number;
}

export interface CalendarState {
  name: string;
  start: ShireDate;
  /** Абсолютный текущий день по календарю Шира. */
  current: number;
  /** Объявленный мастером День Дурина (месяц 0..11, день 1..30). */
  durin: { m: number; d: number };
}

export interface ProvisionsState {
  enabled: boolean;
  partySize: number;
  /** Запас пайков (порций) — счёт, куда зачисляется крафт. */
  stock: number;
  /** Нехватка пайков, накопившаяся при голоде. */
  hunger: number;
  /** Сколько пайков съедено/не хватило в конкретный день. */
  ledger: Record<number, { p: number; u: number }>;
}

/** Слот рецепта пайка: продукт и его количество. */
export interface CraftRecipeSlot {
  key: ResourceKey;
  amount: number;
}

/** Рецепт пайка: набор продуктов и выход пайков за один замес. */
export interface CraftRecipe {
  inputs: CraftRecipeSlot[];
  output: number;
}

export interface CraftLogEntry {
  id: string;
  day: number;
  made: number;
  items: Partial<Record<ResourceKey, number>>;
}

/**
 * Tombstones: id удалённых объектов по коллекциям.
 * Нужны, чтобы удаление, сделанное на одном устройстве,
 * не «воскресало» из remote при слиянии.
 */
export interface DeletedState {
  farm: string[];
  cave: string[];
  entries: string[];
  resources: string[];
  caveLayoutKeys: string[];
  caveIconsKeys: string[];
}

/**
 * Метки времени последнего обновления скалярных полей.
 * При слиянии берётся значение с более свежей меткой (LWW).
 */
export interface FieldUpdatedAt {
  barn?: number;
  treasures?: number;
  provisions?: number;
  peasants?: number;
  craftRecipe?: number;
}

export interface GameData {
  /** Версия схемы данных: нужна, чтобы аккуратно мигрировать старые сохранения. */
  schemaVersion: number;
  treasures: number;
  /** День похода, вычисляется из календаря: current − start + 1. */
  day: number;
  week: number;
  /** Список продуктов: редактируется пользователем, хранится вместе с прогрессом. */
  resources: ResourceMeta[];
  barn: Record<ResourceKey, number>;
  barnLog: BarnLogEntry[];
  farm: FarmElement[];
  cave: CaveObject[];
  /** Расположение построек на картине пещеры и их закрепление. */
  caveLayout: Record<string, CavePlacement>;
  /** Переопределённые значки построек пещеры. */
  caveIcons: Record<string, IconConfig>;
  /** Работники поселения: анимируются на ферме, помогают на кухне. */
  peasants: number;

  /** Календарь Шира и счёт похода. */
  calendar: CalendarState;
  /** Провизия отряда: счёт пайков, отряд, голод. */
  provisions: ProvisionsState;
  /** Летопись: заметки, проекты (планы) и будущие события. */
  entries: JournalEntry[];
  /** Рецепт крафта пайков. */
  craftRecipe: CraftRecipe;
  /** Журнал крафта пайков. */
  craftLog: CraftLogEntry[];
  /** Удалённые id (tombstones) — не даём удалениям отменяться слиянием. */
  deleted: DeletedState;
  /** Метки времени обновления скалярных полей для LWW-слияния. */
  fieldUpdatedAt: FieldUpdatedAt;
}

export type Screen = 'cave' | 'farm' | 'chronicle';

export type Selection =
  | { type: 'cave'; id: string }
  | { type: 'farm'; id: string }
  | null;

export type SyncStatus = 'local' | 'loading' | 'saving' | 'saved' | 'offline' | 'conflict';

export type Quality = 'high' | 'medium' | 'low';

export type ToastTone = 'info' | 'success' | 'warn' | 'error';

export interface ToastMsg {
  id: number;
  text: string;
  tone: ToastTone;
}
