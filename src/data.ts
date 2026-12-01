import { defaultCaveLayout, normalizeCaveLayout } from './caveLayout';
import { normalizeIcon } from './lib/iconFile';
import type {
  CaveObject,
  FarmElement,
  GameData,
  IconConfig,
  Project,
  ResourceKey,
} from './types';

export interface ResourceMeta {
  key: ResourceKey;
  label: string;
  rune: string;
  short: string;
}

export const RESOURCES: ResourceMeta[] = [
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

export const RESOURCE_BY_KEY: Record<ResourceKey, ResourceMeta> = RESOURCES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<ResourceKey, ResourceMeta>,
);

export function emptyBarn(): Record<ResourceKey, number> {
  return RESOURCES.reduce(
    (acc, item) => {
      acc[item.key] = 0;
      return acc;
    },
    {} as Record<ResourceKey, number>,
  );
}

export function weekOf(day: number): number {
  return Math.floor((Math.max(1, day) - 1) / 7) + 1;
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
    area: { x: 70, y: 100, w: 270, h: 190 },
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
    area: { x: 390, y: 90, w: 300, h: 200 },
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
    area: { x: 760, y: 110, w: 330, h: 150 },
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
    area: { x: 80, y: 560, w: 380, h: 190 },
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
    area: { x: 80, y: 350, w: 230, h: 150 },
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
    area: { x: 340, y: 350, w: 230, h: 150 },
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
    area: { x: 600, y: 350, w: 230, h: 150 },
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
    area: { x: 890, y: 330, w: 250, h: 190 },
  },
];

export const DEFAULT_PROJECTS: Project[] = [
  {
    id: 'farm',
    title: 'Ферма Трима',
    description:
      'Главный проект поселения: загоны, клетки и грядки, которые дают еду для экспедиций вглубь Мории. Сейчас построено около 70%.',
    category: 'farm',
    steps: 10,
    currentStep: 7,
    costPerStep: 25,
  },
  {
    id: 'light',
    title: 'Зеркальный свет',
    description:
      'Гномьи зеркала у расщелины направляют настоящий солнечный свет в сады. Система восстановлена полностью.',
    category: 'light',
    steps: 5,
    currentStep: 5,
    costPerStep: 30,
  },
  {
    id: 'smithy',
    title: 'Кузница',
    description:
      'Полноценной кузницы в пещере пока нет. Место выделено у старой наковальни, нужны горн, меха и запас руды.',
    category: 'smithy',
    steps: 6,
    currentStep: 0,
    costPerStep: 40,
  },
  {
    id: 'barricades',
    title: 'Баррикады на выходах',
    description:
      'Перекрыть гоблинскую лестницу и боковые проходы. Пока только в планах.',
    category: 'barricades',
    steps: 4,
    currentStep: 0,
    costPerStep: 30,
  },
  {
    id: 'fortifications',
    title: 'Укрепления поселения',
    description:
      'Стены и ворота вокруг жилой части пещеры. Пока только в планах.',
    category: 'fortifications',
    steps: 8,
    currentStep: 0,
    costPerStep: 45,
  },
];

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
      'Загоны, клетки и грядки на старых гномьих террасах. Ферма даёт пропитание для следующих экспедиций вглубь Мории. Построено около 70%.',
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
    treasures: 1200,
    day: 1,
    week: 1,
    barn: emptyBarn(),
    barnLog: [],
    farm: DEFAULT_FARM.map((item) => ({
      ...item,
      outputPerDay: { ...item.outputPerDay },
      area: { ...item.area },
    })),
    projects: DEFAULT_PROJECTS.map((item) => ({ ...item })),
    cave: DEFAULT_CAVE.map((item) => ({
      ...item,
      stats: item.stats ? item.stats.map((s) => ({ ...s })) : undefined,
    })),
    caveLayout: defaultCaveLayout(),
    caveIcons: {},
    peasants: 10,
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

/** Приводит любой снапшот (в том числе устаревший или пустой) к актуальной модели. */
export function normalizeData(raw: unknown): GameData {
  const base = defaultData();
  if (!raw || typeof raw !== 'object') return base;
  const source = raw as Partial<GameData>;
  const day = safeInt(source.day, base.day, 1);

  const barn = { ...base.barn };
  if (source.barn && typeof source.barn === 'object') {
    for (const item of RESOURCES) {
      barn[item.key] = safeInt((source.barn as Record<string, unknown>)[item.key], 0);
    }
  }

  const farm =
    Array.isArray(source.farm) && source.farm.length > 0
      ? source.farm.map((element) => {
          const fallback = base.farm.find((f) => f.id === element.id) ?? base.farm[0];
          return {
            ...fallback,
            ...element,
            count: safeInt(element.count, fallback.count),
            outputPerDay: { ...(element.outputPerDay ?? fallback.outputPerDay) },
            area: element.area ?? fallback.area,
          } as FarmElement;
        })
      : base.farm;

  const projects =
    Array.isArray(source.projects) && source.projects.length > 0
      ? source.projects.map((project) => {
          const steps = safeInt(project.steps, 1, 1);
          return {
            ...project,
            steps,
            currentStep: Math.min(steps, safeInt(project.currentStep, 0)),
            costPerStep: safeInt(project.costPerStep, 0),
            icon: normalizeIcon(project.icon),
          } as Project;
        })
      : base.projects;

  return {
    treasures: safeInt(source.treasures, base.treasures),
    day,
    week: weekOf(day),
    barn,
    barnLog: Array.isArray(source.barnLog) ? source.barnLog.slice(0, 24) : [],
    farm,
    projects,
    cave: Array.isArray(source.cave) && source.cave.length > 0 ? source.cave : base.cave,
    caveLayout: normalizeCaveLayout(source.caveLayout),
    caveIcons: normalizeCaveIcons(source.caveIcons),
    peasants: safeInt(source.peasants, base.peasants),
  };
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

export function projectPercent(project: Project): number {
  if (project.steps <= 0) return 0;
  return Math.round((project.currentStep / project.steps) * 100);
}

export function projectStage(project: Project): string {
  const percent = projectPercent(project);
  if (percent === 0) return 'Планируется';
  if (percent < 40) return 'Расчистка и фундамент';
  if (percent < 80) return 'Каркас и постройки';
  if (percent < 100) return 'Отделка';
  return 'Построено';
}
