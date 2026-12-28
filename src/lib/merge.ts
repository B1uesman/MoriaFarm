import { emptyDeleted } from '../data';
import { abs } from './shire';
import type {
  BarnLogEntry,
  CaveObject,
  CraftLogEntry,
  DeletedState,
  FarmElement,
  GameData,
  JournalEntry,
  ResourceMeta,
} from '../types';

/**
 * Слияние локальных правок с удалёнными данными.
 * local — текущие несохранённые правки (приоритетные),
 * remote — свежая серверная версия.
 *
 * Правила:
 * - удалённые id (tombstones) с обеих сторон не «воскрешаются»;
 * - barn/treasures/provisions/peasants/craftRecipe: last-write-wins по fieldUpdatedAt (нет метки — приоритет local);
 * - списки (barnLog/craftLog/entries/farm/cave/resources): union local∪remote минус deleted.
 */
export function mergeData(remote: GameData, local: GameData): GameData {
  // Tombstones: объединяем списки удалённых id с обеих сторон.
  const localDeleted = local.deleted ?? emptyDeleted();
  const remoteDeleted = remote.deleted ?? emptyDeleted();
  const unionIds = (a: string[], b: string[]): string[] => Array.from(new Set([...a, ...b]));
  const deleted: DeletedState = {
    farm: unionIds(localDeleted.farm, remoteDeleted.farm),
    cave: unionIds(localDeleted.cave, remoteDeleted.cave),
    entries: unionIds(localDeleted.entries, remoteDeleted.entries),
    resources: unionIds(localDeleted.resources, remoteDeleted.resources),
    caveLayoutKeys: unionIds(localDeleted.caveLayoutKeys, remoteDeleted.caveLayoutKeys),
    caveIconsKeys: unionIds(localDeleted.caveIconsKeys, remoteDeleted.caveIconsKeys),
  };
  const isDeleted = {
    farm: new Set(deleted.farm),
    cave: new Set(deleted.cave),
    entries: new Set(deleted.entries),
    resources: new Set(deleted.resources),
    caveLayoutKeys: new Set(deleted.caveLayoutKeys),
    caveIconsKeys: new Set(deleted.caveIconsKeys),
  };

  // farm: сливаем по id (local приоритетнее), удалённые не воскрешаем
  const localFarmIds = new Set(local.farm.map((f) => f.id));
  const farm = [
    ...local.farm.filter((f) => !isDeleted.farm.has(f.id)),
    ...remote.farm.filter((f) => !localFarmIds.has(f.id) && !isDeleted.farm.has(f.id)),
  ];

  // caveLayout: Record<string, CavePlacement> — local перекрывает remote, удалённые ключи исключены
  const caveLayout: GameData['caveLayout'] = {};
  for (const [key, value] of Object.entries(remote.caveLayout)) {
    if (isDeleted.caveLayoutKeys.has(key)) continue;
    caveLayout[key] = value;
  }
  for (const [key, value] of Object.entries(local.caveLayout)) {
    if (isDeleted.caveLayoutKeys.has(key)) continue;
    caveLayout[key] = value;
  }

  // caveIcons: аналогично caveLayout
  const caveIcons: GameData['caveIcons'] = {};
  for (const [key, value] of Object.entries(remote.caveIcons)) {
    if (isDeleted.caveIconsKeys.has(key)) continue;
    caveIcons[key] = value;
  }
  for (const [key, value] of Object.entries(local.caveIcons)) {
    if (isDeleted.caveIconsKeys.has(key)) continue;
    caveIcons[key] = value;
  }

  // resources: объединение по key (local приоритетнее), удалённые не воскрешаем
  const localResourceKeys = new Set(local.resources.map((r) => r.key));
  const resources = [
    ...local.resources.filter((r) => !isDeleted.resources.has(r.key)),
    ...remote.resources.filter((r) => !localResourceKeys.has(r.key) && !isDeleted.resources.has(r.key)),
  ];

  // barn: last-write-wins по метке времени; без меток — local (обратная совместимость)
  const localBarnAt = local.fieldUpdatedAt?.barn ?? 0;
  const remoteBarnAt = remote.fieldUpdatedAt?.barn ?? 0;
  const barn = remoteBarnAt > localBarnAt ? { ...remote.barn } : { ...local.barn };

  // barnLog: BarnLogEntry[] — объединить по id, убрать дубли, отсортировать, ограничить 24
  const barnLog = mergeById<BarnLogEntry>(local.barnLog, remote.barnLog, (a, b) => {
    if (b.day !== a.day) return b.day - a.day;
    return b.id.localeCompare(a.id) * -1;
  }, 24);

  // craftLog: аналогично
  const craftLog = mergeById<CraftLogEntry>(local.craftLog, remote.craftLog, (a, b) => {
    if (b.day !== a.day) return b.day - a.day;
    return b.id.localeCompare(a.id) * -1;
  }, 24);

  // treasures: last-write-wins по метке времени; без меток — local
  const localTreasuresAt = local.fieldUpdatedAt?.treasures ?? 0;
  const remoteTreasuresAt = remote.fieldUpdatedAt?.treasures ?? 0;
  const treasures = remoteTreasuresAt > localTreasuresAt ? remote.treasures : local.treasures;

  // метки времени: максимум из обеих сторон
  const localProvisionsAt = local.fieldUpdatedAt?.provisions ?? 0;
  const remoteProvisionsAt = remote.fieldUpdatedAt?.provisions ?? 0;
  const localPeasantsAt = local.fieldUpdatedAt?.peasants ?? 0;
  const remotePeasantsAt = remote.fieldUpdatedAt?.peasants ?? 0;
  const localCraftRecipeAt = local.fieldUpdatedAt?.craftRecipe ?? 0;
  const remoteCraftRecipeAt = remote.fieldUpdatedAt?.craftRecipe ?? 0;

  const fieldUpdatedAt: GameData['fieldUpdatedAt'] = {};
  const barnAt = Math.max(localBarnAt, remoteBarnAt);
  const treasuresAt = Math.max(localTreasuresAt, remoteTreasuresAt);
  if (barnAt > 0) fieldUpdatedAt.barn = barnAt;
  if (treasuresAt > 0) fieldUpdatedAt.treasures = treasuresAt;
  const provisionsAt = Math.max(localProvisionsAt, remoteProvisionsAt);
  if (provisionsAt > 0) fieldUpdatedAt.provisions = provisionsAt;
  const peasantsAt = Math.max(localPeasantsAt, remotePeasantsAt);
  if (peasantsAt > 0) fieldUpdatedAt.peasants = peasantsAt;
  const craftRecipeAt = Math.max(localCraftRecipeAt, remoteCraftRecipeAt);
  if (craftRecipeAt > 0) fieldUpdatedAt.craftRecipe = craftRecipeAt;

  // календарь: start/durin/name из local, current — максимум
  const calendar = {
    ...local.calendar,
    current: Math.max(remote.calendar.current, local.calendar.current),
  };

  // provisions: LWW по метке времени; без меток — local (обратная совместимость)
  const provisionsSource = remoteProvisionsAt > localProvisionsAt ? remote.provisions : local.provisions;
  const provisions = {
    ...provisionsSource,
    ledger: { ...provisionsSource.ledger },
  };

  // entries: объединение по id (local приоритетнее), удалённые не воскрешаем, лимит на размер истории
  const localEntryIds = new Set(local.entries.map((entry) => entry.id));
  const entries = [
    ...local.entries.filter((entry) => !isDeleted.entries.has(entry.id)),
    ...remote.entries.filter((entry) => !localEntryIds.has(entry.id) && !isDeleted.entries.has(entry.id)),
  ].slice(0, 2000);

  // craftRecipe: LWW по метке времени; без меток — local
  const craftRecipe = remoteCraftRecipeAt > localCraftRecipeAt ? remote.craftRecipe : local.craftRecipe;

  // peasants: LWW по метке времени; без меток — local
  const peasants = remotePeasantsAt > localPeasantsAt ? remote.peasants : local.peasants;

  // day/week считаем от объединённого календаря
  const day = Math.max(1, calendar.current - abs(calendar.start) + 1);

  // cave: массив CaveObject[] — по id (local приоритетнее), удалённые не воскрешаем
  const localCaveIds = new Set(local.cave.map((c) => c.id));
  const cave = [
    ...local.cave.filter((c) => !isDeleted.cave.has(c.id)),
    ...remote.cave.filter((c) => !localCaveIds.has(c.id) && !isDeleted.cave.has(c.id)),
  ];

  // Итоговая чистка: id, присутствующие в слитых коллекциях, убираем из tombstones
  // (элемент мог быть заново добавлен после удаления).
  const finalDeleted: DeletedState = {
    farm: deleted.farm.filter((id) => !farm.some((f) => f.id === id)),
    cave: deleted.cave.filter((id) => !cave.some((c) => c.id === id)),
    entries: deleted.entries.filter((id) => !entries.some((e) => e.id === id)),
    resources: deleted.resources.filter((key) => !resources.some((r) => r.key === key)),
    caveLayoutKeys: deleted.caveLayoutKeys.filter((key) => !(key in caveLayout)),
    caveIconsKeys: deleted.caveIconsKeys.filter((key) => !(key in caveIcons)),
  };

  return {
    schemaVersion: Math.max(remote.schemaVersion, local.schemaVersion),
    treasures,
    day,
    week: Math.floor((day - 1) / 7) + 1,
    resources,
    barn,
    barnLog,
    farm,
    cave,
    caveLayout,
    caveIcons,
    peasants,
    calendar,
    provisions,
    entries,
    craftRecipe,
    craftLog,
    deleted: finalDeleted,
    fieldUpdatedAt,
  };
}

/** Объединяет два списка по id, убирает дубли, сортирует и ограничивает длину. */
function mergeById<T extends { id: string }>(
  local: T[],
  remote: T[],
  compare: (a: T, b: T) => number,
  limit: number,
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of [...local, ...remote]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  result.sort(compare);
  return result.slice(0, limit);
}

export type { JournalEntry };