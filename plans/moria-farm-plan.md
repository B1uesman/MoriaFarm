# Мория: Ферма Трима — план веб-приложения

## 1. Задача

Одностраничное веб-приложение (без бэкенда) для настольной игры «Кольца Власти»:
визуализация подземного поселения в пещере Трима Бурьянобородого, управление проектами
строительства за «сокровища», учёт дней/недель, амбар и полноэкранный экран фермы
с интерактивными элементами и статистикой.

## 2. Технологии

- Vite + React + TypeScript
- Zustand + `persist` (localStorage) — единый стор
- SVG/CSS для сцен (никаких тяжёлых игровых движков)
- Без бэкенда, сборка в статику
- Хостинг: GitHub Pages, публикация через GitHub Actions (`upload-pages-artifact` + `deploy-pages`), `base: './'`
- Бэкенд: Supabase (Auth + Postgres + Realtime), библиотека `@supabase/supabase-js`

## 3. Арт-дирекшн (в духе Return to Moria)

- Фон сцены пещеры — сепия/угольная скетч-зарисовка по мотивам `trimcave.jpg`
- Палитра: базальт `#14100f`, камень `#241d1a`, бирюзовое свечение ламп `#5fd3c4`,
  янтарные акценты `#e0a35a`, золото/латунь `#c9a227`, бумага-сепия `#e8dcc3`
- Панели — «вырезанные из камня» рамки с двойным кантом, рунные насечки по углам
- Свечение вокруг светильников, вигнетка, зернистость/шум, мягкие тени
- Переход пещера ⇄ ферма — затемнение с приближением камеры

## 4. Экраны и компоновка

```
┌───────────────────────────────────────────────────────────────┐
│ Сокровища [- 1 250 +]  День 12 · Неделя 2 [След. день][След. неделя] │
│                                        [Амбар] [Проекты] [Меню]│
├──────────────────────────────────────────┬────────────────────┤
│                                          │  ПРАВАЯ ПАНЕЛЬ     │
│            СЦЕНА (пещера / ферма)        │  ~33% ширины       │
│            SVG, zoom/pan, hover          │  slide-over        │
│                                          │                    │
└──────────────────────────────────────────┴────────────────────┘
```

- Верхняя панель постоянна на обоих экранах
- Правая панель выезжает при выборе объекта, закрывается по крестику/Esc
- Амбар — всплывающая небольшая панель (поповер/модалка) со сводкой
- Экран фермы — полноэкранная изометрия с кнопкой «← В пещеру Трима»

### 4.1 Адаптивность (ПК, планшет, телефон)

| Диапазон | Верхняя панель | Панель объекта | Сцена |
|---|---|---|---|
| ≥ 1280px | всё в одну строку | slide-over 33% справа | zoom колесом, pan мышью |
| 768–1279px | две строки, компактные кнопки | slide-over 40% | zoom и pan жестами |
| < 768px | компактная, сокровища и календарь в первой строке | bottom-sheet на 65% высоты, закрытие свайпом | pinch-zoom, pan одним пальцем, кнопка сброса вида |

- Touch-таргеты не меньше 44×44px, отступы под `env(safe-area-inset-*)`
- Сцены на SVG с `viewBox`, без фиксированных пикселей
- Шрифты и панели через `clamp()`, никакого горизонтального скролла
- Проверка в DevTools: 1920×1080, 1280×800, 1024×768, 820×1180, 390×844, ландшафт телефона

## 5. Модель данных

```ts
type ResourceKey =
  | 'treasures' | 'eggs' | 'milk' | 'goatMeat' | 'pork' | 'rabbitMeat'
  | 'wool' | 'hides' | 'potatoes' | 'beets' | 'carrots' | 'mushrooms';

interface GameState {
  treasures: number;
  day: number;          // сквозной счётчик дней
  week: number;         // floor((day - 1) / 7) + 1
  barn: Record<ResourceKey, number>;
  barnLog: { day: number; week: number; items: Partial<Record<ResourceKey, number>> }[];
  farm: FarmElement[];
  projects: Project[];
  settlers: { count: number; race: 'human' };
  ui: { screen: 'cave' | 'farm'; selectedId: string | null; barnOpen: boolean };
}

interface FarmElement {
  id: string;
  kind: 'pigs' | 'goats' | 'rabbits' | 'chickens' | 'potatoes' | 'beets' | 'carrots' | 'mushrooms';
  title: string;
  count: number;                       // животных / посадок
  outputPerDay: Partial<Record<ResourceKey, number>>; // правится пользователем
  note?: string;                       // например «40 яиц оставлено для вывода цыплят»
}

interface Project {
  id: string;
  title: string;
  description: string;
  category: 'farm' | 'smithy' | 'barricades' | 'fortifications' | 'light' | 'custom';
  steps: number;                       // всего шагов
  currentStep: number;                 // 0..steps
  costPerStep: number;                 // в сокровищах
  sceneAnchor?: { x: number; y: number }; // позиция на карте пещеры
  icon: string;
}
```

Прогресс проекта = `currentStep / steps`, готовность в % отображается на прогресс-баре.
Стоимость шага и число шагов редактируются «на лету» в панели.

## 6. Исходные данные по нарративу

**Ферма (проект):** шаг 10%, готовность 70% → `steps = 10`, `currentStep = 7`.
**Зеркальный свет (проект):** шаг 20%, готовность 100% → `steps = 5`, `currentStep = 5`,
построено, сцена показывает работающие зеркала и световой столб.
**Кузница:** 0%, место выделено (маркер на карте, проект можно вести).
**Баррикады на выходах:** 0%, в планах.
**Укрепления вокруг поселения:** 0%, в планах.

Элементы фермы:

| Элемент | Кол-во | Продукция за день (по умолчанию, правится) |
|---|---|---|
| Загон для свиней | 9 | мясо 2, шкуры 1 |
| Загон для коз | 10 | молоко 8, шерсть 2 |
| Клетки для кролей | 4 клетки / 4 кроля | мясо 1, шкуры 1 |
| Клетки для кур | 23 курицы (визуально 6 ячеек) | яйца 10 |
| Грядка: картофель | — | картофель 6 |
| Грядка: свекла | — | свекла 5 |
| Грядка: морковь | — | морковь 5 |
| Грибы (полумрак) | — | грибы 4 |

Крестьяне: 10 человек, анимированы на экране фермы, на механику не влияют.

## 7. Игровые правила

- Единственный ресурс для строительства — сокровища. Счётчик правится вручную (+/−, ввод).
- «Следующий день»: `day += 1`, в амбар добавляется сумма `outputPerDay` всех элементов.
- «Следующая неделя»: `day += 7`, начисление ×7 одним действием, `week` пересчитывается.
- «Шаг вперёд» проекта: если `treasures >= costPerStep` и `currentStep < steps` —
  списать стоимость и увеличить шаг; иначе кнопка заблокирована с подсказкой.
- Визуальная стадия объекта на карте зависит от `currentStep / steps`
  (например, ферма: 0–30% — расчистка, 40–70% — каркасы и загоны, 80–100% — готовые постройки).

## 8. Структура файлов

```
src/
  main.tsx, App.tsx
  store/gameStore.ts        // Zustand + persist, действия
  data/defaults.ts          // стартовое состояние по нарративу
  data/resources.ts         // названия, иконки, порядок продуктов
  components/TopBar.tsx
  components/TreasureCounter.tsx
  components/CalendarControls.tsx
  components/BarnPanel.tsx
  components/SidePanel.tsx          // правая slide-over на 33%
  components/ProjectCard.tsx        // прогресс-бар, шаги, стоимость
  components/ProgressBar.tsx
  components/Toast.tsx
  scenes/CaveScene.tsx              // карта пещеры, маркеры объектов
  scenes/FarmScene.tsx              // изометрия фермы
  scenes/farm/PigPen.tsx, GoatPen.tsx, RabbitCages.tsx,
          ChickenCoops.tsx, GardenBed.tsx, MushroomPatch.tsx
  scenes/Peasant.tsx                // анимация крестьян
  styles/tokens.css, styles/globals.css
  utils/time.ts, utils/economy.ts, utils/persistence.ts
```

## 9. Поток данных

```mermaid
flowchart LR
    A[TopBar: день и неделя] --> B[advanceDay / advanceWeek]
    B --> C[aggregateProduction]
    C --> D[zustand store]
    D --> E[BarnPanel и barnLog]
    F[Клик по объекту сцены] --> G[selectedId]
    G --> H[SidePanel]
    H --> I[Правка шагов и стоимости]
    I --> J[buildNextStep списывает сокровища]
    J --> D
    D --> K[persist localStorage как кэш]
    D --> L[Визуальная стадия объекта на сцене]
    D --> M[Supabase game_state]
    M --> N[Realtime на другие устройства]
    N --> D
```

## 10. Критерии готовности

- Счётчик сокровищ и календарь работают, состояние сохраняется после перезагрузки
- Смена дня/недели корректно пополняет амбар и пишет журнал
- Все объекты пещеры кликабельны и открывают панель с описанием и статистикой
- Проекты: добавление нового, правка шагов/стоимости, списание сокровищ за шаг, смена визуальной стадии
- Ферма открывается на весь экран, каждый элемент открывает панель, количества и продукция правятся
- 10 крестьян анимированы, не мешают кликам
- Стиль выдержан в духе Return to Moria, интерфейс на русском
- Корректная работа на ПК, планшете и телефоне (портрет и ландшафт), без горизонтального скролла
- Приложение открывается по ссылке GitHub Pages, состояние сохраняется между визитами
- Без входа игра недоступна; после входа сессия переживает перезагрузку и переоткрытие браузера
- Два устройства видят один и тот же прогресс, чужие изменения приходят без перезагрузки страницы
- При потере сети правки копятся локально и уходят на сервер после восстановления связи

## 11. Деплой на GitHub Pages

- `vite.config.ts`: `base: './'` — ассеты работают и в project-pages, и при открытии из подпапки
- `.github/workflows/deploy.yml`: на push в `main` — `npm ci`, `npm run build`, `upload-pages-artifact` (папка `dist`), `deploy-pages`; права `pages: write`, `id-token: write`
- В настройках репозитория: Pages → Source = GitHub Actions
- Роутинга по путям нет (только состояние), поэтому 404-фолбэк не нужен
- README: локальный запуск `npm install && npm run dev`, сборка `npm run build`, ссылка на опубликованную версию
- `base: './'` не зависит от имени репозитория, менять при переименовании не нужно
- `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY` передаются в сборку из GitHub Secrets (Settings → Secrets and variables → Actions)

## 12. Авторизация и общий прогресс (Supabase)

### Схема БД

```sql
create table public.game_state (
  id text primary key default 'main',
  payload jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.game_state enable row level security;

create policy game_state_read on public.game_state
  for select to authenticated using (true);

create policy game_state_write on public.game_state
  for update to authenticated using (true) with check (true);

alter publication supabase_realtime add table public.game_state;
```

- Одна строка `id = 'main'` — единый общий инстанс для всех пользователей
- Чтение и запись только для роли `authenticated`; `anon` не видит ничего
- `revision` — оптимистическая блокировка, чтобы не затирать чужие правки
- `payload` — полный `GameState` без UI-полей (`screen`, `selectedId`, `barnOpen`)

### Вход

- Экран-заглушка: название, поля «Логин (email)» и «Пароль», чекбокс «Запомнить меня», кнопка «Войти», сообщение об ошибке
- `supabase.auth.signInWithPassword`; текст ошибки нейтральный, без подсказок о существовании аккаунта
- «Запомнить меня»: `localStorage` для сессии, иначе `sessionStorage`; при повторном визите игра открывается сразу
- Выход — в меню верхней панели рядом с email пользователя
- Аккаунты на 3–5 человек создаются вручную в панели Supabase (Authentication → Users), подтверждение email отключается
- Если переменные окружения не заданы — приложение работает в локальном демо-режиме с баннером «Нет подключения к Supabase»

### Синхронизация

- Источник истины — строка в `game_state`; `localStorage` — кэш и офлайн-буфер
- Изменение: оптимистичное обновление стора → debounce 400 мс → `update ... where id = 'main' and revision = base_revision`
- Конфликт (revision не совпала): перечитать серверную версию, применить, повторить запись
- Realtime-подписка на `UPDATE`: чужие изменения применяются, если нет несохранённых локальных правок
- Индикатор в верхней панели: «сохранено», «сохранение», «офлайн», «конфликт»
- Экспорт и импорт JSON остаются как резервная копия и способ переноса состояния
- `service_role`-ключ в клиент не попадает никогда, только публичный `anon` под защитой RLS
