import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clampPlacement, defaultCaveLayout } from './caveLayout';
import {
  campDayOf,
  dailyProduction,
  defaultData,
  emptyBarn,
  normalizeData,
  syncDayWeek,
  weekOf,
} from './data';
import {
  FARM_KIND_LABEL,
  clampFarmArea,
  farmAreas,
  findFreeArea,
  isAnimalKind,
  type FarmArea,
} from './farmLayout';
import { abs, clampProgress } from './lib/shire';
import type {
  BarnLogEntry,
  CraftRecipe,
  CraftRecipeSlot,
  DeletedState,
  FarmElement,
  FarmKind,
  GameData,
  IconConfig,
  JournalEntry,
  JournalType,
  ProvisionsState,
  Quality,
  ResourceKey,
  ResourceMeta,
  Screen,
  Selection,
  ShireDate,
  SyncStatus,
  ToastMsg,
  ToastTone,
} from './types';

export interface ActionResult {
  ok: boolean;
  message: string;
  tone?: ToastTone;
}

export interface EntryInput {
  title: string;
  text: string;
  type: JournalType;
  dateAbs: number;
  progress?: number;
  costPerStep?: number;
}

interface GameStore {
  data: GameData;
  dataVersion: number;
  serverRevision: number;
  /** Версия dataVersion, которая уже подтверждена сервером. dataVersion > savedVersion = есть несохранённые правки. */
  savedVersion: number;
  syncStatus: SyncStatus;

  /** Стек отката: снимки до изменений экономики, дня и летописи. */
  undoStack: UndoEntry[];

  screen: Screen;
  selection: Selection;
  barnOpen: boolean;
  craftOpen: boolean;
  projectsOpen: boolean;
  chronicleOpen: boolean;
  menuOpen: boolean;
  quality: Quality;
  toast: ToastMsg | null;

  mutate: (updater: (data: GameData) => GameData) => void;
  setTreasures: (value: number) => void;
  adjustTreasures: (delta: number) => void;

  /** Двигает календарь на n дней, начисляет продукцию и списывает пайки. */
  advanceDays: (days: number) => ActionResult;
  /** Переход к конкретному абсолютному дню (без начисления/списания). */
  gotoDate: (dateAbs: number) => void;
  setCalendar: (patch: Partial<Pick<GameData['calendar'], 'name' | 'start' | 'current' | 'durin'>>) => void;

  setProvisions: (patch: Partial<Pick<ProvisionsState, 'enabled' | 'partySize' | 'stock' | 'hunger'>>) => void;
  /** Ручная правка запаса пайков на n дней. */
  manualFood: (days: number) => void;

  undo: () => ActionResult;
  canUndo: () => boolean;

  setBarnAmount: (key: ResourceKey, value: number) => void;
  clearBarn: (clearLog?: boolean) => void;

  addResource: (input: { label: string; rune?: string; short?: string }) => ResourceKey | null;
  updateResource: (key: ResourceKey, patch: Partial<Pick<ResourceMeta, 'label' | 'rune' | 'short'>>) => void;
  removeResource: (key: ResourceKey) => ActionResult;

  setFarmCount: (id: string, count: number) => void;
  setFarmOutput: (id: string, resource: ResourceKey, value: number) => void;
  setFarmArea: (id: string, area: FarmArea) => void;
  addFarmElement: (kind: FarmKind) => string;
  removeFarmElement: (id: string) => void;
  updateFarmElement: (
    id: string,
    patch: Partial<Pick<FarmElement, 'title' | 'countLabel' | 'unitLabel' | 'note'>>,
  ) => void;
  setPeasants: (count: number) => void;

  moveCaveObject: (id: string, x: number, y: number) => void;
  setCavePinned: (id: string, pinned: boolean) => void;
  resetCaveLayout: () => void;
  setCaveIcon: (id: string, icon: IconConfig | null) => void;
  resetCaveIcons: () => void;

  /** Записи летописи: заметки, проекты (планы) и события. */
  addEntry: (input: EntryInput) => string;
  updateEntry: (id: string, patch: Partial<EntryInput>) => void;
  removeEntry: (id: string) => ActionResult;
  setEntryProgress: (id: string, value: number) => void;
  changeEntryProgress: (id: string, delta: number) => void;
  /** Шаг проекта: списывает сокровища и даёт +10% прогресса. */
  buildPlanStep: (id: string) => ActionResult;
  setEntryCost: (id: string, cost: number) => void;
  bulkEntryProgress: (ids: string[], delta: number, absolute?: boolean) => ActionResult;
  bulkRemoveEntries: (ids: string[]) => ActionResult;

  /** Крафт пайков: списывает продукты из амбара и зачисляет пайки в провизию. */
  craft: (multiplier: number) => ActionResult;
  setRecipeSlot: (index: number, key: ResourceKey) => void;
  setRecipeSlotAmount: (index: number, amount: number) => void;
  addRecipeSlot: () => void;
  removeRecipeSlot: (index: number) => void;
  setRecipeOutput: (output: number) => void;

  resetGame: () => void;
  exportJson: () => string;
  importJson: (text: string) => ActionResult;
  applyRemote: (data: GameData, revision: number) => void;
  setSyncStatus: (status: SyncStatus) => void;

  setScreen: (screen: Screen) => void;
  select: (selection: Selection) => void;
  closeSelection: () => void;
  setBarnOpen: (open: boolean) => void;
  setCraftOpen: (open: boolean) => void;
  setProjectsOpen: (open: boolean) => void;
  setChronicleOpen: (open: boolean) => void;
  setMenuOpen: (open: boolean) => void;
  setQuality: (quality: Quality) => void;
  showToast: (text: string, tone?: ToastTone) => void;
  clearToast: () => void;
}

function sanitizeInt(value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Максимальная глубина стека отката. */
const UNDO_LIMIT = 30;

/** Снимок состояния для отката. */
interface UndoEntry {
  label: string;
  treasures: number;
  calendar: GameData['calendar'];
  provisions: ProvisionsState;
  resources: ResourceMeta[];
  barn: GameData['barn'];
  barnLog: BarnLogEntry[];
  entries: JournalEntry[];
  craftLog: GameData['craftLog'];
}

function snapshotFor(data: GameData, label: string): UndoEntry {
  return {
    label,
    treasures: data.treasures,
    calendar: { ...data.calendar, start: { ...data.calendar.start }, durin: { ...data.calendar.durin } },
    provisions: {
      ...data.provisions,
      ledger: Object.fromEntries(
        Object.entries(data.provisions.ledger).map(([k, v]) => [k, { ...v }]),
      ),
    },
    resources: data.resources.map((item) => ({ ...item })),
    barn: { ...data.barn },
    barnLog: data.barnLog.map((entry) => ({ ...entry, items: { ...entry.items } })),
    entries: data.entries.map((entry) => ({ ...entry })),
    craftLog: data.craftLog.map((entry) => ({ ...entry, items: { ...entry.items } })),
  };
}

function pushUndo(stack: UndoEntry[], entry: UndoEntry): UndoEntry[] {
  return [entry, ...stack].slice(0, UNDO_LIMIT);
}

/** Генерирует стабильный уникальный ключ продукта из названия. */
function uniqueResourceKey(data: GameData, label: string): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'res';
  const existing = new Set(data.resources.map((item) => item.key));
  if (!existing.has(base)) return base;
  let index = 2;
  while (existing.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

/** Помечает id как удалённые (tombstone), чтобы merge не воскрешал их из remote. */
function markDeleted(data: GameData, collection: keyof DeletedState, ids: string[]): GameData {
  const next = new Set(data.deleted[collection]);
  for (const id of ids) next.add(id);
  return { ...data, deleted: { ...data.deleted, [collection]: Array.from(next) } };
}

/** Снимает id с tombstone-списка (объект добавлен заново). */
function unmarkDeleted(data: GameData, collection: keyof DeletedState, ids: string[]): GameData {
  const drop = new Set(ids);
  return {
    ...data,
    deleted: {
      ...data.deleted,
      [collection]: data.deleted[collection].filter((id) => !drop.has(id)),
    },
  };
}

/** Обновляет амбар с меткой времени (LWW при слиянии). */
function withBarn(data: GameData, barn: GameData['barn']): GameData {
  return { ...data, barn, fieldUpdatedAt: { ...data.fieldUpdatedAt, barn: Date.now() } };
}

/** Обновляет сокровища с меткой времени (LWW при слиянии). */
function withTreasures(data: GameData, treasures: number): GameData {
  return { ...data, treasures, fieldUpdatedAt: { ...data.fieldUpdatedAt, treasures: Date.now() } };
}

/** Обновляет провизию с меткой времени (LWW при слиянии). */
function withProvisions(data: GameData, provisions: GameData['provisions']): GameData {
  return { ...data, provisions, fieldUpdatedAt: { ...data.fieldUpdatedAt, provisions: Date.now() } };
}

/** Обновляет число работников с меткой времени (LWW при слиянии). */
function withPeasants(data: GameData, peasants: number): GameData {
  return { ...data, peasants, fieldUpdatedAt: { ...data.fieldUpdatedAt, peasants: Date.now() } };
}

/** Обновляет рецепт крафта с меткой времени (LWW при слиянии). */
function withCraftRecipe(data: GameData, craftRecipe: GameData['craftRecipe']): GameData {
  return { ...data, craftRecipe, fieldUpdatedAt: { ...data.fieldUpdatedAt, craftRecipe: Date.now() } };
}

/** Добавляет продукцию фермы за days дней и пишет запись в журнал амбара. */
function addProduction(
  data: GameData,
  days: number,
  label: string,
  day: number,
  week: number,
): { barn: GameData['barn']; log: BarnLogEntry[] } {
  const production = dailyProduction(data.farm);
  const barn = { ...data.barn };
  const items: Partial<Record<ResourceKey, number>> = {};
  let hasItems = false;

  for (const [key, perDay] of Object.entries(production)) {
    const resource = key as ResourceKey;
    const amount = (Number(perDay) || 0) * days;
    if (amount <= 0) continue;
    items[resource] = amount;
    barn[resource] = (barn[resource] ?? 0) + amount;
    hasItems = true;
  }

  if (!hasItems) return { barn, log: data.barnLog };

  const entry: BarnLogEntry = {
    id: `${Date.now()}-${day}-${days}`,
    day,
    week,
    label,
    items,
  };

  return { barn, log: [entry, ...data.barnLog].slice(0, 24) };
}

/** Ключ localStorage-кэша игрового состояния (persist). */
export const CACHE_KEY = 'moria-farm-cache';

/** Пометка: какому пользователю принадлежит текущий кэш (см. sync.ts). */
export const CACHE_USER_KEY = `${CACHE_KEY}:user`;

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      data: defaultData(),
      dataVersion: 0,
      serverRevision: 0,
      savedVersion: 0,
      syncStatus: 'local',
      undoStack: [],

      screen: 'cave',
      selection: null,
      barnOpen: false,
      craftOpen: false,
      projectsOpen: false,
      chronicleOpen: false,
      menuOpen: false,
      quality: 'high',
      toast: null,

      mutate: (updater) => {
        const state = get();
        set({ data: syncDayWeek(updater(state.data)), dataVersion: state.dataVersion + 1 });
      },

      setTreasures: (value) => {
        const state = get();
        const treasures = sanitizeInt(value);
        if (treasures === state.data.treasures) return;
        set({ data: withTreasures(state.data, treasures), dataVersion: state.dataVersion + 1 });
      },

      adjustTreasures: (delta) => {
        const state = get();
        const treasures = sanitizeInt(state.data.treasures + delta);
        set({ data: withTreasures(state.data, treasures), dataVersion: state.dataVersion + 1 });
      },

      advanceDays: (days) => {
        const state = get();
        const n = sanitizeInt(Math.abs(days), 0, 3650) * Math.sign(days);
        if (!n) return { ok: false, message: 'Введите число дней: плюс вперёд, минус назад.', tone: 'warn' };

        const data = state.data;
        const startAbs = abs(data.calendar.start);
        if (data.calendar.current + n < startAbs) {
          return { ok: false, message: 'Раньше начала похода не уйти.', tone: 'warn' };
        }

        const old = data.calendar.current;
        const current = old + n;
        const provisions: ProvisionsState = {
          ...data.provisions,
          ledger: Object.fromEntries(
            Object.entries(data.provisions.ledger).map(([k, v]) => [k, { ...v }]),
          ),
        };
        let consumed = 0;
        let shortage = 0;
        let refunded = 0;

        if (provisions.enabled) {
          if (n > 0) {
            for (let d = old + 1; d <= current; d += 1) {
              const need = provisions.partySize;
              const paid = Math.min(need, provisions.stock);
              const unpaid = need - paid;
              provisions.stock -= paid;
              provisions.hunger = Math.min(99999, provisions.hunger + unpaid);
              const record = provisions.ledger[d] ?? { p: 0, u: 0 };
              record.p += paid;
              record.u += unpaid;
              provisions.ledger[d] = record;
              consumed += paid;
              shortage += unpaid;
            }
          } else {
            for (let d = old; d > current; d -= 1) {
              const record = provisions.ledger[d];
              if (!record) continue;
              provisions.stock = Math.min(99999, provisions.stock + record.p);
              provisions.hunger = Math.max(0, provisions.hunger - record.u);
              refunded += record.p;
              delete provisions.ledger[d];
            }
          }
        }

        const nextDay = campDayOf({ ...data.calendar, current });
        const nextWeek = weekOf(nextDay);
        const label = n > 0 ? `День ${nextDay}` : `Откат к дню ${nextDay}`;
        const { barn, log } = addProduction(data, Math.abs(n), label, nextDay, nextWeek);

        const calendar = { ...data.calendar, current };
        set({
          data: syncDayWeek(
            withBarn(
              withProvisions(
                {
                  ...data,
                  calendar,
                  barnLog: log,
                },
                provisions,
              ),
              barn,
            ),
          ),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(data, label)),
        });

        // События и наступившие планы.
        const due = data.entries.filter(
          (entry) => entry.type === 'plan' && entry.progress < 100 && entry.dateAbs > old && entry.dateAbs <= current,
        );
        let message = n > 0
          ? `Промотано: +${n} дн. · съедено ${consumed} порц.`
          : `Отмотано: ${n} дн. · возвращено ${refunded} порц.`;
        let tone: ToastTone = 'info';
        if (shortage) {
          message += ` · нехватка +${shortage}`;
          tone = 'error';
        } else if (due.length) {
          message += ` · наступил план «${due[0].title}»`;
          tone = 'warn';
        }
        return { ok: true, message, tone };
      },

      gotoDate: (dateAbs) => {
        const state = get();
        const data = state.data;
        const startAbs = abs(data.calendar.start);
        const current = Math.max(startAbs, Math.round(dateAbs));
        if (current === data.calendar.current) return;
        set({
          data: syncDayWeek({ ...data, calendar: { ...data.calendar, current } }),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(data, 'Переход к дате')),
        });
      },

      setCalendar: (patch) => {
        const state = get();
        const data = state.data;
        const calendar = {
          ...data.calendar,
          ...patch,
          start: patch.start ? { ...patch.start } : data.calendar.start,
          durin: patch.durin ? { ...patch.durin } : data.calendar.durin,
        };
        calendar.current = Math.max(abs(calendar.start), calendar.current);
        set({
          data: syncDayWeek({ ...data, calendar }),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(data, 'Настройки похода')),
        });
      },

      setProvisions: (patch) => {
        const state = get();
        const data = state.data;
        const provisions: ProvisionsState = { ...data.provisions, ...patch };
        provisions.partySize = sanitizeInt(provisions.partySize, 1, 30);
        provisions.stock = sanitizeInt(provisions.stock, 0, 99999);
        provisions.hunger = sanitizeInt(provisions.hunger, 0, 99999);
        set({
          data: withProvisions(data, provisions),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(data, 'Провизия')),
        });
      },

      manualFood: (days) => {
        const state = get();
        const data = state.data;
        const provisions: ProvisionsState = { ...data.provisions };
        const amount = days * provisions.partySize;
        if (amount > 0) {
          const cover = Math.min(amount, provisions.hunger);
          provisions.hunger -= cover;
          provisions.stock = sanitizeInt(provisions.stock + (amount - cover), 0, 99999);
        } else {
          provisions.stock = Math.max(0, provisions.stock + amount);
        }
        set({
          data: withProvisions(data, provisions),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(data, 'Правка пайков')),
        });
      },

      undo: () => {
        const state = get();
        const [entry, ...rest] = state.undoStack;
        if (!entry) return { ok: false, message: 'Нечего отменять', tone: 'info' };
        // Восстановленные объекты снимаем с tombstone-списков, чтобы их не выбило при merge.
        const restored = unmarkDeleted(
          unmarkDeleted(
            withTreasures(
              withBarn(
                withProvisions(
                  syncDayWeek({
                    ...state.data,
                    calendar: entry.calendar,
                    resources: entry.resources,
                    barnLog: entry.barnLog,
                    entries: entry.entries,
                    craftLog: entry.craftLog,
                  }),
                  entry.provisions,
                ),
                entry.barn,
              ),
              entry.treasures,
            ),
            'entries',
            entry.entries.map((item) => item.id),
          ),
          'resources',
          entry.resources.map((item) => item.key),
        );
        set({
          data: restored,
          dataVersion: state.dataVersion + 1,
          undoStack: rest,
        });
        return { ok: true, message: `Отменено: ${entry.label}`, tone: 'success' };
      },

      canUndo: () => get().undoStack.length > 0,

      setBarnAmount: (key, value) => {
        const state = get();
        const amount = sanitizeInt(value, 0);
        if ((state.data.barn[key] ?? 0) === amount) return;
        set({
          data: withBarn(state.data, { ...state.data.barn, [key]: amount }),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, `Амбар: ${key}`)),
        });
      },

      clearBarn: (clearLog = false) => {
        const state = get();
        set({
          data: withBarn(
            {
              ...state.data,
              barnLog: clearLog ? [] : state.data.barnLog,
            },
            emptyBarn(state.data.resources),
          ),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(
            state.undoStack,
            snapshotFor(state.data, clearLog ? 'Очистка амбара и журнала' : 'Очистка амбара'),
          ),
        });
        get().showToast(clearLog ? 'Амбар и журнал очищены' : 'Амбар очищен', 'warn');
      },

      addResource: (input) => {
        const state = get();
        const label = input.label.trim();
        if (!label) return null;
        const key = uniqueResourceKey(state.data, label);
        const resource: ResourceMeta = {
          key,
          label,
          rune: (input.rune ?? '').trim() || '•',
          short: (input.short ?? '').trim(),
        };
        set({
          data: unmarkDeleted(
            {
              ...state.data,
              resources: [...state.data.resources, resource],
              barn: { ...state.data.barn, [key]: 0 },
            },
            'resources',
            [key],
          ),
          dataVersion: state.dataVersion + 1,
        });
        return key;
      },

      updateResource: (key, patch) => {
        const state = get();
        const resources = state.data.resources.map((item) =>
          item.key === key
            ? {
                ...item,
                label: patch.label !== undefined ? patch.label : item.label,
                rune: patch.rune !== undefined ? patch.rune : item.rune,
                short: patch.short !== undefined ? patch.short : item.short,
              }
            : item,
        );
        set({ data: { ...state.data, resources }, dataVersion: state.dataVersion + 1 });
      },

      removeResource: (key) => {
        const state = get();
        const used = state.data.farm.some((element) => key in element.outputPerDay);
        if (used) {
          return { ok: false, message: 'Продукт используется в продукции фермы', tone: 'error' };
        }
        const barn = { ...state.data.barn };
        delete barn[key];
        set({
          data: markDeleted(
            withBarn(
              {
                ...state.data,
                resources: state.data.resources.filter((item) => item.key !== key),
              },
              barn,
            ),
            'resources',
            [key],
          ),
          dataVersion: state.dataVersion + 1,
        });
        return { ok: true, message: 'Продукт удалён', tone: 'success' };
      },

      setFarmCount: (id, count) => {
        const state = get();
        const value = sanitizeInt(count, 0, 999);
        const farm = state.data.farm.map((element) =>
          element.id === id ? { ...element, count: value } : element,
        );
        set({ data: { ...state.data, farm }, dataVersion: state.dataVersion + 1 });
      },

      setFarmOutput: (id, resource, value) => {
        const state = get();
        const amount = sanitizeInt(value, 0, 999);
        const farm = state.data.farm.map((element) =>
          element.id === id
            ? { ...element, outputPerDay: { ...element.outputPerDay, [resource]: amount } }
            : element,
        );
        set({ data: { ...state.data, farm }, dataVersion: state.dataVersion + 1 });
      },

      setFarmArea: (id, area) => {
        const state = get();
        const next = clampFarmArea(area);
        const farm = state.data.farm.map((element) =>
          element.id === id ? { ...element, area: next } : element,
        );
        set({ data: { ...state.data, farm }, dataVersion: state.dataVersion + 1 });
      },

      addFarmElement: (kind) => {
        const state = get();
        const id = `farm-${Date.now()}`;
        const animal = isAnimalKind(kind);
        const area = findFreeArea(farmAreas(state.data.farm), 3, animal ? 3 : 2);
        const element: FarmElement = {
          id,
          kind,
          title: FARM_KIND_LABEL[kind],
          count: 1,
          countLabel: animal ? 'особей' : 'грядка',
          unitLabel: animal ? 'особь' : 'грядка',
          outputPerDay: {},
          area,
        };
        set({
          data: unmarkDeleted(
            { ...state.data, farm: [...state.data.farm, element] },
            'farm',
            [id],
          ),
          dataVersion: state.dataVersion + 1,
        });
        return id;
      },

      removeFarmElement: (id) => {
        const state = get();
        set({
          data: markDeleted(
            { ...state.data, farm: state.data.farm.filter((element) => element.id !== id) },
            'farm',
            [id],
          ),
          dataVersion: state.dataVersion + 1,
        });
      },

      updateFarmElement: (id, patch) => {
        const state = get();
        const farm = state.data.farm.map((element) =>
          element.id === id ? { ...element, ...patch } : element,
        );
        set({ data: { ...state.data, farm }, dataVersion: state.dataVersion + 1 });
      },

      setPeasants: (count) => {
        const state = get();
        set({
          data: withPeasants(state.data, sanitizeInt(count, 0, 999)),
          dataVersion: state.dataVersion + 1,
        });
      },

      moveCaveObject: (id, x, y) => {
        const state = get();
        const current = state.data.caveLayout[id] ?? { x, y };
        const next = clampPlacement({ ...current, x, y });
        set({
          data: { ...state.data, caveLayout: { ...state.data.caveLayout, [id]: next } },
          dataVersion: state.dataVersion + 1,
        });
      },

      setCavePinned: (id, pinned) => {
        const state = get();
        const current = state.data.caveLayout[id];
        if (!current) return;
        set({
          data: {
            ...state.data,
            caveLayout: { ...state.data.caveLayout, [id]: { ...current, pinned } },
          },
          dataVersion: state.dataVersion + 1,
        });
      },

      resetCaveLayout: () => {
        const state = get();
        set({
          data: { ...state.data, caveLayout: defaultCaveLayout() },
          dataVersion: state.dataVersion + 1,
        });
        get().showToast('Постройки возвращены на исходные места', 'info');
      },

      setCaveIcon: (id, icon) => {
        const state = get();
        const caveIcons = { ...state.data.caveIcons };
        if (icon) caveIcons[id] = icon;
        else delete caveIcons[id];
        set({
          data: { ...state.data, caveIcons },
          dataVersion: state.dataVersion + 1,
        });
      },

      resetCaveIcons: () => {
        const state = get();
        set({
          data: { ...state.data, caveIcons: {} },
          dataVersion: state.dataVersion + 1,
        });
        get().showToast('Значки построек возвращены к исходным', 'info');
      },

      addEntry: (input) => {
        const state = get();
        const id = `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const progress = input.type === 'plan' ? clampProgress(input.progress ?? 0) : 0;
        const entry: JournalEntry = {
          id,
          dateAbs: Math.max(0, Math.round(input.dateAbs)),
          type: input.type,
          title: input.title.trim().slice(0, 200) || 'Новая запись',
          text: input.text.slice(0, 20000),
          progress,
          costPerStep: input.type === 'plan' ? sanitizeInt(input.costPerStep ?? 25, 0, 9999) : undefined,
          done: input.type === 'plan' && progress >= 100,
          created: Date.now(),
        };
        set({
          data: { ...state.data, entries: [...state.data.entries, entry] },
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, 'Новая запись')),
        });
        return id;
      },

      updateEntry: (id, patch) => {
        const state = get();
        const entries = state.data.entries.map((entry) => {
          if (entry.id !== id) return entry;
          const type = patch.type ?? entry.type;
          const progress = type === 'plan' ? clampProgress(patch.progress ?? entry.progress) : 0;
          return {
            ...entry,
            type,
            title: patch.title !== undefined ? patch.title.trim().slice(0, 200) : entry.title,
            text: patch.text !== undefined ? patch.text.slice(0, 20000) : entry.text,
            dateAbs: patch.dateAbs !== undefined ? Math.max(0, Math.round(patch.dateAbs)) : entry.dateAbs,
            progress,
            costPerStep:
              type === 'plan'
                ? sanitizeInt(patch.costPerStep ?? entry.costPerStep ?? 25, 0, 9999)
                : undefined,
            done: type === 'plan' && progress >= 100,
          };
        });
        set({
          data: { ...state.data, entries },
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, 'Правка записи')),
        });
      },

      removeEntry: (id) => {
        const state = get();
        const entry = state.data.entries.find((item) => item.id === id);
        if (!entry) return { ok: false, message: 'Запись не найдена', tone: 'error' };
        set({
          data: markDeleted(
            { ...state.data, entries: state.data.entries.filter((item) => item.id !== id) },
            'entries',
            [id],
          ),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, 'Удаление записи')),
        });
        return { ok: true, message: `Запись удалена: «${entry.title}»`, tone: 'info' };
      },

      setEntryProgress: (id, value) => {
        const state = get();
        const entry = state.data.entries.find((item) => item.id === id);
        if (!entry || entry.type !== 'plan') return;
        const progress = clampProgress(value);
        if (progress === entry.progress) return;
        const entries = state.data.entries.map((item) =>
          item.id === id ? { ...item, progress, done: progress >= 100 } : item,
        );
        set({
          data: { ...state.data, entries },
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, `Прогресс: ${entry.title}`)),
        });
      },

      changeEntryProgress: (id, delta) => {
        const state = get();
        const entry = state.data.entries.find((item) => item.id === id);
        if (!entry || entry.type !== 'plan') return;
        get().setEntryProgress(id, entry.progress + delta);
      },

      buildPlanStep: (id) => {
        const state = get();
        const entry = state.data.entries.find((item) => item.id === id);
        if (!entry || entry.type !== 'plan') {
          return { ok: false, message: 'Проект не найден', tone: 'error' };
        }
        if (entry.progress >= 100) return { ok: false, message: 'Проект уже завершён', tone: 'info' };
        const cost = sanitizeInt(entry.costPerStep ?? 0, 0, 9999);
        if (state.data.treasures < cost) {
          return { ok: false, message: 'Недостаточно сокровищ для следующего шага', tone: 'warn' };
        }
        const progress = clampProgress(entry.progress + 10);
        const entries = state.data.entries.map((item) =>
          item.id === id ? { ...item, progress, done: progress >= 100 } : item,
        );
        set({
          data: withTreasures(
            { ...state.data, entries },
            state.data.treasures - cost,
          ),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, `Шаг: ${entry.title}`)),
        });
        return { ok: true, message: `Шаг выполнен: ${entry.title} · −${cost} сокровищ`, tone: 'success' };
      },

      setEntryCost: (id, cost) => {
        const state = get();
        const entries = state.data.entries.map((entry) =>
          entry.id === id && entry.type === 'plan'
            ? { ...entry, costPerStep: sanitizeInt(cost, 0, 9999) }
            : entry,
        );
        set({ data: { ...state.data, entries }, dataVersion: state.dataVersion + 1 });
      },

      bulkEntryProgress: (ids, delta, absolute = false) => {
        const state = get();
        const targets = state.data.entries.filter(
          (entry) => ids.includes(entry.id) && entry.type === 'plan',
        );
        if (!targets.length) return { ok: false, message: 'Среди выбранных записей нет проектов.', tone: 'warn' };
        const targetIds = new Set(targets.map((entry) => entry.id));
        const entries = state.data.entries.map((entry) => {
          if (!targetIds.has(entry.id)) return entry;
          const progress = absolute ? 100 : clampProgress(entry.progress + delta);
          return { ...entry, progress, done: progress >= 100 };
        });
        set({
          data: { ...state.data, entries },
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, 'Массовая правка проектов')),
        });
        return {
          ok: true,
          message: absolute ? `Проекты завершены: ${targets.length}` : `Обновлено проектов: ${targets.length}`,
          tone: 'success',
        };
      },

      bulkRemoveEntries: (ids) => {
        const state = get();
        const idSet = new Set(ids);
        const count = state.data.entries.filter((entry) => idSet.has(entry.id)).length;
        if (!count) return { ok: false, message: 'Ничего не выбрано', tone: 'warn' };
        set({
          data: markDeleted(
            { ...state.data, entries: state.data.entries.filter((entry) => !idSet.has(entry.id)) },
            'entries',
            ids,
          ),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(state.data, 'Удаление записей')),
        });
        return { ok: true, message: `Удалено записей: ${count}`, tone: 'info' };
      },

      craft: (multiplier) => {
        const state = get();
        const data = state.data;
        const recipe = data.craftRecipe;
        const times = sanitizeInt(multiplier, 1, 999);
        if (!recipe.inputs.length) {
          return { ok: false, message: 'В рецепте нет продуктов', tone: 'warn' };
        }
        const missing: string[] = [];
        for (const slot of recipe.inputs) {
          const need = slot.amount * times;
          const have = data.barn[slot.key] ?? 0;
          if (have < need) {
            const meta = data.resources.find((item) => item.key === slot.key);
            missing.push(`${meta?.label ?? slot.key}: нужно ${need}, есть ${have}`);
          }
        }
        if (missing.length) {
          return { ok: false, message: `Не хватает продуктов — ${missing.join('; ')}`, tone: 'warn' };
        }
        const barn = { ...data.barn };
        const items: Partial<Record<ResourceKey, number>> = {};
        for (const slot of recipe.inputs) {
          const need = slot.amount * times;
          barn[slot.key] = (barn[slot.key] ?? 0) - need;
          items[slot.key] = need;
        }
        const made = recipe.output * times;
        const provisions: ProvisionsState = {
          ...data.provisions,
          stock: sanitizeInt(data.provisions.stock + made, 0, 99999),
        };
        const log = [
          {
            id: `${Date.now()}-${made}`,
            day: data.day,
            made,
            items,
          },
          ...data.craftLog,
        ].slice(0, 24);
        set({
          data: withBarn(withProvisions({ ...data, craftLog: log }, provisions), barn),
          dataVersion: state.dataVersion + 1,
          undoStack: pushUndo(state.undoStack, snapshotFor(data, 'Крафт пайков')),
        });
        return { ok: true, message: `Скрафчено пайков: ${made}. Всего на складе: ${provisions.stock}`, tone: 'success' };
      },

      setRecipeSlot: (index, key) => {
        const state = get();
        const inputs = state.data.craftRecipe.inputs.map((slot, i) =>
          i === index ? { ...slot, key } : slot,
        );
        set({
          data: withCraftRecipe(state.data, { ...state.data.craftRecipe, inputs }),
          dataVersion: state.dataVersion + 1,
        });
      },

      setRecipeSlotAmount: (index, amount) => {
        const state = get();
        const inputs = state.data.craftRecipe.inputs.map((slot, i) =>
          i === index ? { ...slot, amount: sanitizeInt(amount, 1, 999) } : slot,
        );
        set({
          data: withCraftRecipe(state.data, { ...state.data.craftRecipe, inputs }),
          dataVersion: state.dataVersion + 1,
        });
      },

      addRecipeSlot: () => {
        const state = get();
        const used = new Set(state.data.craftRecipe.inputs.map((slot) => slot.key));
        const next = state.data.resources.find((item) => !used.has(item.key));
        if (!next) return;
        const inputs: CraftRecipeSlot[] = [...state.data.craftRecipe.inputs, { key: next.key, amount: 3 }];
        set({
          data: withCraftRecipe(state.data, { ...state.data.craftRecipe, inputs }),
          dataVersion: state.dataVersion + 1,
        });
      },

      removeRecipeSlot: (index) => {
        const state = get();
        const inputs = state.data.craftRecipe.inputs.filter((_, i) => i !== index);
        set({
          data: withCraftRecipe(state.data, { ...state.data.craftRecipe, inputs }),
          dataVersion: state.dataVersion + 1,
        });
      },

      setRecipeOutput: (output) => {
        const state = get();
        set({
          data: withCraftRecipe(state.data, {
            ...state.data.craftRecipe,
            output: sanitizeInt(output, 1, 999),
          }),
          dataVersion: state.dataVersion + 1,
        });
      },

      resetGame: () => {
        const state = get();
        set({
          data: defaultData(),
          dataVersion: state.dataVersion + 1,
          undoStack: [],
          selection: null,
          screen: 'cave',
        });
        get().showToast('Прогресс сброшен к началу истории', 'warn');
      },

      exportJson: () => JSON.stringify(get().data, null, 2),

      importJson: (text) => {
        try {
          const parsed = JSON.parse(text);
          const data = normalizeData(parsed);
          const state = get();
          set({
            data,
            dataVersion: state.dataVersion + 1,
            undoStack: [],
            selection: null,
          });
          return { ok: true, message: 'Состояние импортировано', tone: 'success' };
        } catch {
          return { ok: false, message: 'Не удалось прочитать JSON', tone: 'error' };
        }
      },

      applyRemote: (data, revision) => {
        // Чужие изменения приходят извне: локальный стек отката к ним не относится.
        set((state) => ({
          data,
          serverRevision: revision,
          savedVersion: state.dataVersion,
          syncStatus: 'saved',
          undoStack: [],
        }));
      },

      setSyncStatus: (syncStatus) => set({ syncStatus }),

      setScreen: (screen) => set({ screen, selection: null, barnOpen: false }),

      select: (selection) =>
        set({ selection, barnOpen: false, craftOpen: false, projectsOpen: false, chronicleOpen: false, menuOpen: false }),

      closeSelection: () => set({ selection: null }),

      setBarnOpen: (barnOpen) =>
        set({ barnOpen, craftOpen: false, selection: null, projectsOpen: false, chronicleOpen: false, menuOpen: false }),

      setCraftOpen: (craftOpen) =>
        set({ craftOpen, barnOpen: false, selection: null, projectsOpen: false, chronicleOpen: false, menuOpen: false }),

      setProjectsOpen: (projectsOpen) =>
        set({ projectsOpen, selection: null, barnOpen: false, craftOpen: false, chronicleOpen: false, menuOpen: false }),

      setChronicleOpen: (chronicleOpen) =>
        set({ chronicleOpen, selection: null, barnOpen: false, craftOpen: false, projectsOpen: false, menuOpen: false }),

      setMenuOpen: (menuOpen) =>
        set({ menuOpen, barnOpen: false, craftOpen: false, projectsOpen: false, chronicleOpen: false }),

      setQuality: (quality) => set({ quality }),

      showToast: (text, tone = 'info') => set({ toast: { id: Date.now(), text, tone } }),

      clearToast: () => set({ toast: null }),
    }),
    {
      name: CACHE_KEY,
      version: 2,
      // Версии синхронизации персистятся: после перезагрузки/деплоя можно
      // отличить несохранённые локальные правки и не затереть их сервером.
      partialize: (state) =>
        ({
          data: state.data,
          quality: state.quality,
          dataVersion: state.dataVersion,
          serverRevision: state.serverRevision,
          savedVersion: state.savedVersion,
        }) as unknown as GameStore,
      merge: (persisted, current) => {
        const cache = persisted as Partial<GameStore> | undefined;
        return {
          ...current,
          data: normalizeData(cache?.data),
          quality: cache?.quality ?? current.quality,
          dataVersion: cache?.dataVersion ?? 0,
          serverRevision: cache?.serverRevision ?? 0,
          savedVersion: cache?.savedVersion ?? 0,
        };
      },
    },
  ),
);
