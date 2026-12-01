import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clampPlacement, defaultCaveLayout } from './caveLayout';
import { dailyProduction, defaultData, normalizeData, weekOf } from './data';
import type {
  BarnLogEntry,
  GameData,
  IconConfig,
  Project,
  ProjectInput,
  Quality,
  ResourceKey,
  Screen,
  Selection,
  SyncStatus,
  ToastMsg,
  ToastTone,
} from './types';

interface GameStore {
  data: GameData;
  dataVersion: number;
  serverRevision: number;
  syncStatus: SyncStatus;

  screen: Screen;
  selection: Selection;
  barnOpen: boolean;
  projectsOpen: boolean;
  menuOpen: boolean;
  quality: Quality;
  toast: ToastMsg | null;

  mutate: (updater: (data: GameData) => GameData) => void;
  setTreasures: (value: number) => void;
  adjustTreasures: (delta: number) => void;
  advanceDay: () => void;
  advanceWeek: () => void;

  setFarmCount: (id: string, count: number) => void;
  setFarmOutput: (id: string, resource: ResourceKey, value: number) => void;

  moveCaveObject: (id: string, x: number, y: number) => void;
  setCavePinned: (id: string, pinned: boolean) => void;
  resetCaveLayout: () => void;
  setCaveIcon: (id: string, icon: IconConfig | null) => void;
  setProjectIcon: (id: string, icon: IconConfig | null) => void;
  resetCaveIcons: () => void;

  setProjectStep: (id: string, step: number) => void;
  updateProject: (
    id: string,
    patch: Partial<Pick<Project, 'title' | 'description' | 'steps' | 'costPerStep'>>,
  ) => void;
  buildNextStep: (id: string) => { ok: boolean; message: string };
  addProject: (input: ProjectInput) => string;

  resetGame: () => void;
  exportJson: () => string;
  importJson: (text: string) => { ok: boolean; message: string };
  applyRemote: (data: GameData, revision: number) => void;
  setSyncStatus: (status: SyncStatus) => void;

  setScreen: (screen: Screen) => void;
  select: (selection: Selection) => void;
  closeSelection: () => void;
  setBarnOpen: (open: boolean) => void;
  setProjectsOpen: (open: boolean) => void;
  setMenuOpen: (open: boolean) => void;
  setQuality: (quality: Quality) => void;
  showToast: (text: string, tone?: ToastTone) => void;
  clearToast: () => void;
}

function sanitizeInt(value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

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

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      data: defaultData(),
      dataVersion: 0,
      serverRevision: 0,
      syncStatus: 'local',

      screen: 'cave',
      selection: null,
      barnOpen: false,
      projectsOpen: false,
      menuOpen: false,
      quality: 'high',
      toast: null,

      mutate: (updater) => {
        const state = get();
        set({ data: updater(state.data), dataVersion: state.dataVersion + 1 });
      },

      setTreasures: (value) => {
        const state = get();
        const treasures = sanitizeInt(value);
        if (treasures === state.data.treasures) return;
        set({ data: { ...state.data, treasures }, dataVersion: state.dataVersion + 1 });
      },

      adjustTreasures: (delta) => {
        const state = get();
        const treasures = sanitizeInt(state.data.treasures + delta);
        set({ data: { ...state.data, treasures }, dataVersion: state.dataVersion + 1 });
      },

      advanceDay: () => {
        const state = get();
        const nextDay = state.data.day + 1;
        const nextWeek = weekOf(nextDay);
        const label = `День ${nextDay}`;
        const { barn, log } = addProduction(state.data, 1, label, nextDay, nextWeek);
        set({
          data: { ...state.data, day: nextDay, week: nextWeek, barn, barnLog: log },
          dataVersion: state.dataVersion + 1,
        });
      },

      advanceWeek: () => {
        const state = get();
        const nextDay = state.data.day + 7;
        const nextWeek = weekOf(nextDay);
        const { barn, log } = addProduction(state.data, 7, `Неделя ${nextWeek}`, nextDay, nextWeek);
        set({
          data: { ...state.data, day: nextDay, week: nextWeek, barn, barnLog: log },
          dataVersion: state.dataVersion + 1,
        });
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

      setProjectIcon: (id, icon) => {
        const state = get();
        const projects = state.data.projects.map((project) =>
          project.id === id ? { ...project, icon: icon ?? undefined } : project,
        );
        set({ data: { ...state.data, projects }, dataVersion: state.dataVersion + 1 });
      },

      resetCaveIcons: () => {
        const state = get();
        set({
          data: {
            ...state.data,
            caveIcons: {},
            projects: state.data.projects.map((project) => ({ ...project, icon: undefined })),
          },
          dataVersion: state.dataVersion + 1,
        });
        get().showToast('Значки построек возвращены к исходным', 'info');
      },

      setProjectStep: (id, step) => {
        const state = get();
        const projects = state.data.projects.map((project) =>
          project.id === id
            ? { ...project, currentStep: sanitizeInt(step, 0, project.steps) }
            : project,
        );
        set({ data: { ...state.data, projects }, dataVersion: state.dataVersion + 1 });
      },

      updateProject: (id, patch) => {
        const state = get();
        const projects = state.data.projects.map((project) => {
          if (project.id !== id) return project;
          const steps =
            patch.steps !== undefined ? sanitizeInt(patch.steps, 1, 60) : project.steps;
          return {
            ...project,
            ...patch,
            steps,
            currentStep: Math.min(project.currentStep, steps),
            costPerStep:
              patch.costPerStep !== undefined
                ? sanitizeInt(patch.costPerStep, 0, 9999)
                : project.costPerStep,
          };
        });
        set({ data: { ...state.data, projects }, dataVersion: state.dataVersion + 1 });
      },

      buildNextStep: (id) => {
        const state = get();
        const project = state.data.projects.find((item) => item.id === id);
        if (!project) return { ok: false, message: 'Проект не найден' };
        if (project.currentStep >= project.steps) {
          return { ok: false, message: 'Проект уже завершён' };
        }
        if (state.data.treasures < project.costPerStep) {
          return { ok: false, message: 'Недостаточно сокровищ для следующего шага' };
        }
        const projects = state.data.projects.map((item) =>
          item.id === id ? { ...item, currentStep: item.currentStep + 1 } : item,
        );
        set({
          data: {
            ...state.data,
            treasures: state.data.treasures - project.costPerStep,
            projects,
          },
          dataVersion: state.dataVersion + 1,
        });
        return { ok: true, message: `Шаг выполнен: ${project.title}` };
      },

      addProject: (input) => {
        const state = get();
        const id = `custom-${Date.now()}`;
        // Позиция не задаётся заранее: значок появляется в свободной точке
        // и дальше перетаскивается в любое место картины.
        const project: Project = {
          id,
          title: input.title.trim() || 'Новый проект',
          description: input.description.trim(),
          category: input.category,
          steps: sanitizeInt(input.steps, 1, 60),
          currentStep: 0,
          costPerStep: sanitizeInt(input.costPerStep, 0, 9999),
          custom: true,
          icon: input.icon,
        };
        set({
          data: { ...state.data, projects: [...state.data.projects, project] },
          dataVersion: state.dataVersion + 1,
        });
        return id;
      },

      resetGame: () => {
        const state = get();
        set({
          data: defaultData(),
          dataVersion: state.dataVersion + 1,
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
          set({ data, dataVersion: state.dataVersion + 1, selection: null });
          return { ok: true, message: 'Состояние импортировано' };
        } catch {
          return { ok: false, message: 'Не удалось прочитать JSON' };
        }
      },

      applyRemote: (data, revision) => {
        set({ data, serverRevision: revision, syncStatus: 'saved' });
      },

      setSyncStatus: (syncStatus) => set({ syncStatus }),

      setScreen: (screen) => set({ screen, selection: null, barnOpen: false }),

      select: (selection) => set({ selection, barnOpen: false, projectsOpen: false, menuOpen: false }),

      closeSelection: () => set({ selection: null }),

      setBarnOpen: (barnOpen) => set({ barnOpen, selection: null, projectsOpen: false, menuOpen: false }),

      setProjectsOpen: (projectsOpen) =>
        set({ projectsOpen, selection: null, barnOpen: false, menuOpen: false }),

      setMenuOpen: (menuOpen) => set({ menuOpen, barnOpen: false, projectsOpen: false }),

      setQuality: (quality) => set({ quality }),

      showToast: (text, tone = 'info') => set({ toast: { id: Date.now(), text, tone } }),

      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'moria-farm-cache',
      version: 1,
      partialize: (state) =>
        ({ data: state.data, quality: state.quality }) as unknown as GameStore,
      merge: (persisted, current) => {
        const cache = persisted as Partial<GameStore> | undefined;
        return {
          ...current,
          data: normalizeData(cache?.data),
          quality: cache?.quality ?? current.quality,
        };
      },
    },
  ),
);
