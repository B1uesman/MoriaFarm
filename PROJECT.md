# Мория · Ферма Трима — рабочая документация

## Цель
Веб-приложение для настольной игры по «Кольцам Власти»: подземное поселение
в пещере Трима Бурьянобородого. Карта пещеры с интерактивными объектами,
проекты строительства за «сокровища», календарь дней/недель, амбар и
полноэкранная изометрия фермы. Общий прогресс для нескольких устройств.

## Стек
React 18 + TypeScript + Vite 4 · Zustand (persist → localStorage) ·
Supabase (Auth + Postgres + Realtime) · деплой на GitHub Pages (Actions).
Репозиторий: `B1uesman/MoriaFarm`, production-ветка `main`.

## Экраны
Три экрана под общей верхней панелью: **Пещера** (карта на значках),
**Ферма** (изометрия), **Летопись** (календарь Шира, проекты-планы, события,
провизия/пайки, крафт).

## Ключевые решения
- Единый стор GameData, `payload` целиком синхронизируется в Supabase
  (`game_state`, строка `id='main'`), оптимистичная блокировка по `revision`.
- Летопись — источник проектов и событий (`JournalEntry`); проекты на карте
  пещеры привязаны к планам по ключу.
- Провизия = пайки; крафт пайков из продуктов амбара.
- Режимы: Демо (нет `.env.local`) и Общий (Supabase, экран входа).

## Синхронизация Supabase (защита от потери между деплоями)
- **Tombstones** (`deleted` в GameData): удаления синхронизируются, элементы
  не воскресают из remote.
- **Пустые массивы** — валидное состояние «удалено всё» (дефолты не
  подставляются, если поле присутствует).
- **Dirty-состояние персистится** (`dataVersion/serverRevision/savedVersion`):
  несохранённые правки выживают перезагрузку и уходят через `mergeData`.
- **Пустой payload** сида не затирает локальный прогресс.
- **Надёжный flush** на pagehide/visibilitychange через REST `keepalive:true`.
- **Realtime** слушает все события; barn/treasures — last-write-wins по
  `fieldUpdatedAt`.
- **История снапшотов** `game_state_history` (миграция 0002) — страховка/откат.
- `SCHEMA_VERSION = 5`; старые сохранения мигрируют в normalizeData.

## Статус задач
- [x] Баг значков карты: подпись отрывалась от значка, hover-зона больше
      значка → привязаны к `iconSize`, добавлен `labelDy`.
- [x] Надёжная синхронизация Supabase (tombstones, dirty-persist, keepalive,
      realtime `*`, миграция 0002, история снапшотов).
- [x] Переделка поля фермы: объёмная терраса, рваная кромка пещеры, сетка
      клеток, скалы/сталактиты, пещерный свет. Загоны не тронуты.
- [x] Мобильная шапка: текстовые подписи разделов вместо рун, nav отдельной
      строкой, тексты action-кнопок, компактнее высота.
- [x] Производительность фермы: убраны тропы и пруд; животные без анимации
      на mobile/low; на medium/low отключены shaft-breathe/glow/ripple;
      автодетект → low на слабом железе; React.memo пола (нет полного
      ре-рендера на клик/драг); декор вдвое на low. Сетка клеток сохранена.
- [ ] Визуальная приёмка (скриншоты) — за пользователем.

## Структура
```
src/
  App.tsx, store.ts, data.ts, types.ts, caveLayout.ts, farmLayout.ts
  lib/  supabase.ts, sync.ts, merge.ts, shire.ts, iconFile.ts
  components/  TopBar, SidePanel, BarnPanel, ProjectsPanel, CraftPanel, ...
  scenes/  CaveScene.tsx, FarmScene.tsx, ChronicleScene.tsx, iso/
  styles/globals.css
supabase/migrations/  0001_init.sql, 0002_sync_safety.sql
plans/moria-farm-plan.md   исходный план
```

## Запуск
```bash
npm install && npm run dev      # http://localhost:5173
npm run build                   # tsc --noEmit && vite build
npm run typecheck
```
