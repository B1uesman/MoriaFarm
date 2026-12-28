import { defaultCaveLayout, normalizeCaveLayout } from './caveLayout';
import { normalizeFarmArea } from './farmLayout';
import { normalizeIcon } from './lib/iconFile';
import { abs, clampProgress, fromAbs } from './lib/shire';
import type {
  CaveObject,
  CraftRecipe,
  DeletedState,
  FarmElement,
  GameData,
  IconConfig,
  JournalEntry,
  ResourceKey,
  ResourceMeta,
  ShireDate,
} from './types';

export type { ResourceMeta };

/** Текущая версия схемы данных. Увеличивается при несовместимых изменениях модели. */
export const SCHEMA_VERSION = 5;

/** Стартовый список продуктов. Пользователь может его менять, тогда данные в game_state важнее. */
export const DEFAULT_RESOURCES: ResourceMeta[] = [
  { key: 'eggs', label: 'Яйца', rune: 'ᛟ', short: 'шт.' },
  { key: 'milk', label: 'Молоко', rune: 'ᛞ', short: 'кр.' },
  { key: 'pork', label: 'Свинина', rune: 'ᚱ', short: 'кг' },
  { key: 'goatMeat', label: 'Козлятина', rune: 'ᚷ', short: 'кг' },
  { key: 'rabbitMeat', label: 'Крольчатина', rune: 'ᚹ', short: 'кг' },
  { key: 'hides', label: 'Шкуры', rune: 'ᛊ', short: 'шт.' },
  { key: 'wool', label: 'Шерсть', rune: 'ᛗ', short: 'мот.' },
  { key: 'potatoes', label: 'Картофель', rune: 'ᛏ', short: 'кг' },
  { key: 'beets', label: 'Свёкла', rune: 'ᛒ', short: 'кг' },
  { key: 'carrots', label: 'Морковь', rune: 'ᚲ', short: 'кг' },
  { key: 'mushrooms', label: 'Грибы', rune: 'ᚢ', short: 'кг' },
];

/** Список продуктов по умолчанию (для мест, где нет доступа к стору). */
export const RESOURCES: ResourceMeta[] = DEFAULT_RESOURCES;

export function resourceByKey(
  resources: ResourceMeta[],
): Record<ResourceKey, ResourceMeta> {
  return resources.reduce(
    (acc, item) => {
      acc[item.key] = item;
      return acc;
    },
    {} as Record<ResourceKey, ResourceMeta>,
  );
}

/** Словарь продуктов из текущего состояния. */
export function resourcesOf(data: GameData): Record<ResourceKey, ResourceMeta> {
  return resourceByKey(data.resources);
}

export function emptyBarn(resources: ResourceMeta[] = DEFAULT_RESOURCES): Record<ResourceKey, number> {
  return resources.reduce(
    (acc, item) => {
      acc[item.key] = 0;
      return acc;
    },
    {} as Record<ResourceKey, number>,
  );
}

/** Стартовый запас амбара: с ним можно сразу готовить пайки на кухне. */
const DEFAULT_BARN_STOCK: Record<ResourceKey, number> = {
  eggs: 12,
  milk: 8,
  pork: 6,
  goatMeat: 4,
  rabbitMeat: 3,
  hides: 2,
  wool: 2,
  potatoes: 12,
  beets: 9,
  carrots: 9,
  mushrooms: 9,
};

export function defaultBarn(resources: ResourceMeta[] = DEFAULT_RESOURCES): Record<ResourceKey, number> {
  const barn = emptyBarn(resources);
  for (const item of resources) {
    if (item.key in DEFAULT_BARN_STOCK) barn[item.key] = DEFAULT_BARN_STOCK[item.key];
  }
  return barn;
}

export function weekOf(day: number): number {
  return Math.floor((Math.max(1, day) - 1) / 7) + 1;
}

/** День похода: разница между текущим днём и началом + 1. */
export function campDayOf(calendar: GameData['calendar']): number {
  return Math.max(1, calendar.current - abs(calendar.start) + 1);
}

/** Пересчитывает day/week из календаря. */
export function syncDayWeek(data: GameData): GameData {
  const day = campDayOf(data.calendar);
  return { ...data, day, week: weekOf(day) };
}

export const DEFAULT_FARM: FarmElement[] = [
  {
    id: 'pigs',
    kind: 'pigs',
    title: 'Загон для свиней',
    count: 9,
    countLabel: 'свиней',
    unitLabel: 'свинья',
    outputPerDay: { pork: 2, hides: 1 },
    note: 'Свиньи роются в тёплой земле у старой стены.',
    area: { x: 4, y: 3, w: 4, h: 3 },
  },
  {
    id: 'goats',
    kind: 'goats',
    title: 'Загон для коз',
    count: 10,
    countLabel: 'коз',
    unitLabel: 'коза',
    outputPerDay: { milk: 8, wool: 2 },
    note: 'Козы дают молоко и шерсть, любят каменные уступы.',
    area: { x: 10, y: 2, w: 4, h: 3 },
  },
  {
    id: 'rabbits',
    kind: 'rabbits',
    title: 'Клетки для кролей',
    count: 4,
    countLabel: 'кролей',
    unitLabel: 'кроль',
    outputPerDay: { rabbitMeat: 1, hides: 1 },
    note: 'Четыре клетки у восточной стены, сено меняют каждый день.',
    area: { x: 3, y: 8, w: 3, h: 2 },
  },
  {
    id: 'chickens',
    kind: 'chickens',
    title: 'Клетки для кур',
    count: 23,
    countLabel: 'куриц',
    unitLabel: 'курица',
    outputPerDay: { eggs: 10 },
    note: '40 яиц оставлено для вывода цыплят. Визуально — шесть клеток.',
    area: { x: 16, y: 6, w: 5, h: 3 },
  },
  {
    id: 'potatoes',
    kind: 'potatoes',
    title: 'Грядка: картофель',
    count: 1,
    countLabel: 'грядка',
    unitLabel: 'грядка',
    outputPerDay: { potatoes: 6 },
    note: 'Картофель занял старые гномьи террасы у воды.',
    area: { x: 7, y: 8, w: 3, h: 3 },
  },
  {
    id: 'beets',
    kind: 'beets',
    title: 'Грядка: свёкла',
    count: 1,
    countLabel: 'грядка',
    unitLabel: 'грядка',
    outputPerDay: { beets: 5 },
    note: 'Свёкла хорошо идёт на тёплом свету лампы.',
    area: { x: 11, y: 9, w: 3, h: 3 },
  },
  {
    id: 'carrots',
    kind: 'carrots',
    title: 'Грядка: морковь',
    count: 1,
    countLabel: 'грядка',
    unitLabel: 'грядка',
    outputPerDay: { carrots: 5 },
    note: 'Морковь растёт вдоль каменного жёлоба с водой.',
    area: { x: 8, y: 13, w: 3, h: 3 },
  },
  {
    id: 'mushrooms',
    kind: 'mushrooms',
    title: 'Грибная делянка',
    count: 1,
    countLabel: 'делянка',
    unitLabel: 'делянка',
    outputPerDay: { mushrooms: 4 },
    note: 'Грибам нужен полумрак — делянка укрыта в тени скалы.',
    darkness: true,
    area: { x: 4, y: 13, w: 3, h: 3 },
  },
];

/** Кампания и календарь по умолчанию: значения из актуального HTML-проекта. */
export const DEFAULT_CALENDAR: GameData['calendar'] = {
  name: 'Мория · Наследие Дурина',
  start: { y: 1365, m: 3, d: 11 },
  current: 498356,
  durin: { m: 10, d: 1 },
};

export const DEFAULT_PROVISIONS: GameData['provisions'] = {
  enabled: true,
  partySize: 5,
  stock: 46,
  hunger: 0,
  ledger: {},
};

/** Рецепт пайка по умолчанию: 4 грядки по 3 единицы, выход 1 паёк. */
export const DEFAULT_CRAFT_RECIPE: CraftRecipe = {
  inputs: [
    { key: 'potatoes', amount: 3 },
    { key: 'beets', amount: 3 },
    { key: 'carrots', amount: 3 },
    { key: 'mushrooms', amount: 3 },
  ],
  output: 1,
};

/** Летопись по умолчанию: планы стройки и события из HTML-проекта (точные даты). */
export function defaultEntries(): JournalEntry[] {
  const start = abs(DEFAULT_CALENDAR.start);
  const plan = (
    id: string,
    title: string,
    dateAbs: number,
    progress: number,
    costPerStep: number,
  ): JournalEntry => ({
    id,
    dateAbs,
    type: 'plan',
    title,
    text: '',
    progress: clampProgress(progress),
    costPerStep,
    done: clampProgress(progress) >= 100,
    created: Date.now(),
  });
  return [
    plan('farm', 'Ферма', 498318, 70, 25),
    plan('smithy', 'Кузница', 498352, 0, 40),
    {
      id: 'frora',
      dateAbs: 498378,
      type: 'event',
      title: 'Встреча с Фророй',
      text: 'Встреча за тролевыми зарослями',
      progress: 0,
      done: false,
      created: Date.now(),
    },
    plan('light', 'Зеркальный свет', start, 0, 30),
    plan('barricades', 'Баррикады на выходах', start, 0, 30),
    plan('fortifications', 'Укрепления поселения', start, 0, 45),
  ];
}

export const DEFAULT_CAVE: CaveObject[] = [
  {
    id: 'tower',
    title: 'Башня Трима',
    subtitle: 'Дворец короля',
    description:
      'Высокая гномья башня на каменном возвышении. Когда-то это был дворец Трима Бурьянобородого. Стены почти скрыты растительностью, а орки стараются держаться подальше: говорят, внутри обитают призраки.',
    rune: 'ᛏ',
    x: 63,
    y: 40,
    stats: [
      { label: 'Обзор', value: 'Большая часть пещеры' },
      { label: 'Орки', value: 'Обходят стороной' },
    ],
  },
  {
    id: 'mirror',
    title: 'Расщелина Трима',
    subtitle: 'Система зеркал',
    description:
      'Большая природная трещина в потолке. Через неё когда-то попадали солнечный свет и дождевая вода. Вокруг сохранились каменные площадки и остатки больших зеркал.',
    rune: 'ᛗ',
    x: 62,
    y: 23,
    projectId: 'light',
    stats: [{ label: 'Состояние', value: 'Восстановлено' }],
  },
  {
    id: 'lamps',
    title: 'Старые светильники',
    subtitle: 'Холодный и тёплый свет',
    description:
      'Два древних гномьих светильника. Один даёт холодный свет, похожий на лунный, другой — тёплый, напоминающий солнечный. Рядом растения заметно здоровее.',
    rune: 'ᛚ',
    x: 73,
    y: 47,
    stats: [
      { label: 'Холодный', value: 'Лунный свет' },
      { label: 'Тёплый', value: 'Солнечный свет' },
    ],
  },
  {
    id: 'healing',
    title: 'Дом исцеления',
    subtitle: 'Старые записи и сады',
    description:
      'Среди старых построек сохранилось здание, которое использовали как дом исцеления. Внутри ещё можно найти остатки гномьих лекарственных садов и записи, часть книг и инструментов испорчена водой.',
    rune: 'ᛒ',
    x: 42,
    y: 61,
    stats: [{ label: 'Записи', value: 'Частично уцелели' }],
  },
  {
    id: 'water',
    title: 'Затопленные сады',
    subtitle: 'Слепая рыба',
    description:
      'В низинах образовались озёра и болота, в прозрачной воде мелькает слепая рыба. На берегах — остатки костров, рыбьи кости и простые крючья: здесь рыбачат гоблины.',
    rune: 'ᛁ',
    x: 51,
    y: 77,
    stats: [
      { label: 'Рыба', value: 'Много' },
      { label: 'Гоблины', value: 'Приходят рыбачить' },
    ],
  },
  {
    id: 'farm',
    title: 'Ферма',
    subtitle: 'Главный проект поселения',
    description:
      'Загоны, клетки и грядки на старых гномьих террасах. Ферма даёт пропитание для следующих экспедиций вглубь Мории.',
    rune: 'ᚠ',
    x: 40,
    y: 71,
    projectId: 'farm',
    farmEntry: true,
  },
  {
    id: 'smithy',
    title: 'Площадка кузницы',
    subtitle: 'Размечено место',
    description:
      'Место под кузницу выделено у старой стены, но горна и мехов пока нет. Нужен запас руды и крепкие руки.',
    rune: 'ᛊ',
    x: 55,
    y: 61,
    projectId: 'smithy',
  },
  {
    id: 'goblin',
    title: 'Лестница гоблинов',
    subtitle: 'Завалена героями',
    description:
      'Старый гномий проход, которым регулярно пользуются гоблины: отпечатки ног, верёвки, кострища и рыбьи кости. Следы ведут глубже в Морию. Вход завален, но баррикады пока в планах.',
    rune: 'ᛖ',
    x: 87,
    y: 36,
    projectId: 'barricades',
  },
  {
    id: 'walls',
    title: 'Укрепления поселения',
    subtitle: 'Только в планах',
    description:
      'Стены и ворота вокруг жилой части пещеры. Пещера велика, и далеко не все её уголки исследованы.',
    rune: 'ᛟ',
    x: 31,
    y: 63,
    projectId: 'fortifications',
  },
];

export function defaultData(): GameData {
  return {
    schemaVersion: SCHEMA_VERSION,
    treasures: 1200,
    day: campDayOf(DEFAULT_CALENDAR),
    week: weekOf(campDayOf(DEFAULT_CALENDAR)),
    resources: DEFAULT_RESOURCES.map((item) => ({ ...item })),
    barn: defaultBarn(),
    barnLog: [],
    farm: DEFAULT_FARM.map((item) => ({
      ...item,
      outputPerDay: { ...item.outputPerDay },
      area: { ...item.area },
    })),
    cave: DEFAULT_CAVE.map((item) => ({
      ...item,
      stats: item.stats ? item.stats.map((s) => ({ ...s })) : undefined,
    })),
    caveLayout: defaultCaveLayout(),
    caveIcons: {},
    peasants: 10,
    calendar: { ...DEFAULT_CALENDAR, start: { ...DEFAULT_CALENDAR.start }, durin: { ...DEFAULT_CALENDAR.durin } },
    provisions: { ...DEFAULT_PROVISIONS, ledger: {} },
    entries: defaultEntries(),
    craftRecipe: { inputs: DEFAULT_CRAFT_RECIPE.inputs.map((s) => ({ ...s })), output: DEFAULT_CRAFT_RECIPE.output },
    craftLog: [],
    deleted: emptyDeleted(),
    fieldUpdatedAt: {},
  };
}

/** Пустое состояние tombstones (для старых сохранений и сброса). */
export function emptyDeleted(): DeletedState {
  return {
    farm: [],
    cave: [],
    entries: [],
    resources: [],
    caveLayoutKeys: [],
    caveIconsKeys: [],
  };
}

function safeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function safeInt(value: unknown, fallback: number, min = 0): number {
  return Math.max(min, Math.round(safeNumber(value, fallback)));
}

function normalizeCaveIcons(raw: unknown): Record<string, IconConfig> {
  if (!raw || typeof raw !== 'object') return {};
  const icons: Record<string, IconConfig> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!id) continue;
    const icon = normalizeIcon(value);
    if (icon) icons[id] = icon;
  }
  return icons;
}

/**
 * Нормализует список продуктов. Пользовательские продукты сохраняются,
 * дефолтные добавляются, если их нет; ключи уникальны, поля заполнены.
 */
export function normalizeResources(raw: unknown): ResourceMeta[] {
  const result: ResourceMeta[] = [];
  const seen = new Set<string>();

  const push = (item: unknown) => {
    if (!item || typeof item !== 'object') return;
    const source = item as Partial<ResourceMeta>;
    const key = typeof source.key === 'string' && source.key ? source.key : '';
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push({
      key,
      label: typeof source.label === 'string' && source.label ? source.label : key,
      rune: typeof source.rune === 'string' ? source.rune : '•',
      short: typeof source.short === 'string' ? source.short : '',
    });
  };

  // Пустой массив — валидное состояние («все продукты удалены»): дефолты НЕ подставляем.
  if (Array.isArray(raw)) {
    raw.forEach(push);
    return result;
  }

  DEFAULT_RESOURCES.forEach(push);
  return result;
}

/** Приводит произвольный массив к списку уникальных непустых строк. */
function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

/**
 * Нормализует tombstones. Старые сохранения без поля deleted получают пустые списки.
 */
export function normalizeDeleted(raw: unknown): DeletedState {
  const source =
    raw && typeof raw === 'object' ? (raw as Partial<Record<keyof DeletedState, unknown>>) : {};
  return {
    farm: normalizeStringArray(source.farm),
    cave: normalizeStringArray(source.cave),
    entries: normalizeStringArray(source.entries),
    resources: normalizeStringArray(source.resources),
    caveLayoutKeys: normalizeStringArray(source.caveLayoutKeys),
    caveIconsKeys: normalizeStringArray(source.caveIconsKeys),
  };
}

/** Нормализует метки времени LWW для скалярных полей. */
function normalizeFieldUpdatedAt(raw: unknown): GameData['fieldUpdatedAt'] {
  const result: GameData['fieldUpdatedAt'] = {};
  if (!raw || typeof raw !== 'object') return result;
  const source = raw as Record<string, unknown>;
  const pick = (key: keyof GameData['fieldUpdatedAt']) => {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) result[key] = value;
  };
  pick('barn');
  pick('treasures');
  pick('provisions');
  pick('peasants');
  pick('craftRecipe');
  return result;
}

function normalizeShireDate(raw: unknown, fallback: ShireDate): ShireDate {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const source = raw as Partial<ShireDate>;
  const y = safeInt(source.y, fallback.y, 1);
  if (typeof source.s === 'string' && source.s) {
    return { y, s: source.s };
  }
  return { y, m: safeInt(source.m, 0, 0), d: safeInt(source.d, 1, 1) };
}

function normalizeCalendar(raw: unknown, legacyDay?: unknown): GameData['calendar'] {
  const base = DEFAULT_CALENDAR;
  if (!raw || typeof raw !== 'object') {
    const calendar = { ...base, start: { ...base.start }, durin: { ...base.durin } };
    // Миграция старых сохранений фермы: был линейный day без календаря.
    if (typeof legacyDay === 'number' && Number.isFinite(legacyDay)) {
      calendar.current = abs(calendar.start) + Math.max(1, Math.round(legacyDay)) - 1;
    }
    return calendar;
  }
  const source = raw as Partial<GameData['calendar']>;
  const current = safeInt(source.current, base.current, 0);
  const start = normalizeShireDate(source.start, base.start);
  const startAbs = abs(start);
  // Текущий день не может быть раньше начала похода.
  const fixedCurrent = Math.max(startAbs, current);
  const durin = source.durin && typeof source.durin === 'object'
    ? {
        m: Math.min(11, safeInt(source.durin.m, base.durin.m, 0)),
        d: Math.min(30, safeInt(source.durin.d, base.durin.d, 1)),
      }
    : { ...base.durin };
  return {
    name:
      typeof source.name === 'string' && source.name.trim()
        ? source.name.trim().slice(0, 120)
        : base.name,
    start,
    current: fixedCurrent,
    durin,
  };
}

function normalizeLedger(raw: unknown): GameData['provisions']['ledger'] {
  const ledger: GameData['provisions']['ledger'] = {};
  if (!raw || typeof raw !== 'object') return ledger;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const day = Math.floor(Number(key));
    if (!Number.isFinite(day) || day < 0 || !value || typeof value !== 'object') continue;
    const item = value as { p?: unknown; u?: unknown };
    const p = safeInt(item.p, 0, 0);
    const u = safeInt(item.u, 0, 0);
    if (p || u) ledger[day] = { p, u };
  }
  return ledger;
}

function normalizeProvisions(raw: unknown): GameData['provisions'] {
  const base = DEFAULT_PROVISIONS;
  if (!raw || typeof raw !== 'object') {
    return { ...base, ledger: {} };
  }
  const source = raw as Partial<GameData['provisions']>;
  return {
    enabled: source.enabled !== false,
    partySize: Math.min(30, safeInt(source.partySize, base.partySize, 1)),
    stock: safeInt(source.stock, base.stock, 0),
    hunger: safeInt(source.hunger, base.hunger, 0),
    ledger: normalizeLedger(source.ledger),
  };
}

function normalizeEntry(raw: unknown): JournalEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Partial<JournalEntry>;
  const dateAbs = Math.floor(Number(source.dateAbs));
  if (!Number.isFinite(dateAbs) || dateAbs < 0) return null;
  if (typeof source.title !== 'string' || !source.title.trim()) return null;
  const type =
    source.type === 'plan' || source.type === 'event' || source.type === 'note'
      ? source.type
      : 'note';
  const progress = type === 'plan' ? clampProgress(Number(source.progress) || 0) : 0;
  return {
    id: typeof source.id === 'string' && source.id ? source.id : `entry-${dateAbs}-${Math.random().toString(36).slice(2)}`,
    dateAbs,
    type,
    title: source.title.trim().slice(0, 200),
    text: typeof source.text === 'string' ? source.text.slice(0, 20000) : '',
    progress,
    costPerStep: type === 'plan' ? safeInt(source.costPerStep, 25, 0) : undefined,
    done: type === 'plan' ? progress >= 100 : false,
    created: safeInt(source.created, Date.now(), 0),
  };
}

function normalizeEntries(raw: unknown): JournalEntry[] {
  // Отсутствующее поле — дефолты (старые сохранения); пустой массив — «все записи удалены».
  if (!Array.isArray(raw)) return defaultEntries();
  const seen = new Set<string>();
  const result: JournalEntry[] = [];
  for (const item of raw) {
    const entry = normalizeEntry(item);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    result.push(entry);
  }
  return result;
}

function normalizeCraftRecipe(raw: unknown): CraftRecipe {
  const base = DEFAULT_CRAFT_RECIPE;
  if (!raw || typeof raw !== 'object') {
    return { inputs: base.inputs.map((s) => ({ ...s })), output: base.output };
  }
  const source = raw as Partial<CraftRecipe>;
  const inputs = Array.isArray(source.inputs)
    ? source.inputs
        .map((slot) => {
          if (!slot || typeof slot !== 'object') return null;
          const s = slot as Partial<CraftRecipe['inputs'][number]>;
          const key = typeof s.key === 'string' ? s.key : '';
          if (!key) return null;
          return { key, amount: safeInt(s.amount, 1, 1) };
        })
        .filter((slot): slot is CraftRecipe['inputs'][number] => slot !== null)
    : [];
  return {
    inputs: inputs.length > 0 ? inputs : base.inputs.map((s) => ({ ...s })),
    output: safeInt(source.output, base.output, 1),
  };
}

/** Приводит любой снапшот (в том числе устаревший или пустой) к актуальной модели. */
export function normalizeData(raw: unknown): GameData {
  const base = defaultData();
  if (!raw || typeof raw !== 'object') return base;
  const source = raw as Partial<GameData>;

  const resources = normalizeResources(source.resources);

  const barn = defaultBarn(resources);
  if (source.barn && typeof source.barn === 'object') {
    for (const item of resources) {
      barn[item.key] = safeInt((source.barn as Record<string, unknown>)[item.key], 0);
    }
  }

  // Пустой массив — валидное состояние («всё удалено»), дефолты подставляем
  // только если поля вообще нет (старые сохранения / сид-снапшот).
  const farm = Array.isArray(source.farm)
    ? source.farm
        .filter((element) => element && typeof element === 'object')
        .map((element) => {
          const item = element as Partial<FarmElement>;
          const fallback = base.farm.find((f) => f.id === item.id) ?? base.farm[0];
          return {
            ...fallback,
            ...item,
            count: safeInt(item.count, fallback.count),
            outputPerDay: { ...(item.outputPerDay ?? fallback.outputPerDay) },
            area: normalizeFarmArea(item.area, fallback.area),
          } as FarmElement;
        })
    : base.farm;

  const deleted = normalizeDeleted(source.deleted);

  const data: GameData = {
    schemaVersion: SCHEMA_VERSION,
    treasures: safeInt(source.treasures, base.treasures),
    day: base.day,
    week: base.week,
    resources,
    barn,
    barnLog: Array.isArray(source.barnLog) ? source.barnLog.slice(0, 24) : [],
    farm,
    cave: Array.isArray(source.cave) ? source.cave : base.cave,
    caveLayout: normalizeCaveLayout(source.caveLayout),
    caveIcons: normalizeCaveIcons(source.caveIcons),
    peasants: safeInt(source.peasants, base.peasants),
    calendar: normalizeCalendar(source.calendar, source.day),
    provisions: normalizeProvisions(source.provisions),
    entries: normalizeEntries(source.entries),
    craftRecipe: normalizeCraftRecipe(source.craftRecipe),
    craftLog: Array.isArray(source.craftLog) ? source.craftLog.slice(0, 24) : [],
    deleted,
    fieldUpdatedAt: normalizeFieldUpdatedAt(source.fieldUpdatedAt),
  };

  // Страховка: объекты, помеченные как удалённые, не попадают в снапшот.
  const deletedFarm = new Set(deleted.farm);
  const deletedCave = new Set(deleted.cave);
  const deletedEntries = new Set(deleted.entries);
  const deletedResources = new Set(deleted.resources);
  data.farm = data.farm.filter((element) => !deletedFarm.has(element.id));
  data.cave = data.cave.filter((object) => !deletedCave.has(object.id));
  data.entries = data.entries.filter((entry) => !deletedEntries.has(entry.id));
  data.resources = data.resources.filter((resource) => !deletedResources.has(resource.key));
  if (deleted.caveLayoutKeys.length) {
    for (const key of deleted.caveLayoutKeys) delete data.caveLayout[key];
  }
  if (deleted.caveIconsKeys.length) {
    for (const key of deleted.caveIconsKeys) delete data.caveIcons[key];
  }

  return syncDayWeek(data);
}

/** Суммарная суточная продукция всех элементов фермы. */
export function dailyProduction(farm: FarmElement[]): Partial<Record<ResourceKey, number>> {
  const total: Partial<Record<ResourceKey, number>> = {};
  for (const element of farm) {
    for (const [key, value] of Object.entries(element.outputPerDay)) {
      const resource = key as ResourceKey;
      total[resource] = (total[resource] ?? 0) + (Number(value) || 0);
    }
  }
  return total;
}

/** Процент готовности плана (записи летописи). */
export function planPercent(entry: JournalEntry): number {
  return entry.type === 'plan' ? clampProgress(entry.progress) : 0;
}

/** Стадия плана по проценту готовности. */
export function planStage(percent: number): string {
  if (percent === 0) return 'Планируется';
  if (percent < 40) return 'Расчистка и фундамент';
  if (percent < 80) return 'Каркас и постройки';
  if (percent < 100) return 'Отделка';
  return 'Построено';
}

/** Находит план летописи по ключу (для привязки объектов пещеры). */
export function planById(entries: JournalEntry[], id?: string): JournalEntry | undefined {
  if (!id) return undefined;
  return entries.find((entry) => entry.id === id && entry.type === 'plan');
}

/** Проверяет, входит ли абсолютный день в диапазон даты Шира. */
export function yearOfAbs(a: number): number {
  return fromAbs(a).y;
}
