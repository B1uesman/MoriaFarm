import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store';
import { planById, planPercent, planStage, resourceByKey } from '../data';
import {
  FARM_AREA_MAX_H,
  FARM_AREA_MAX_W,
  FARM_AREA_MIN,
  clampFarmArea,
} from '../farmLayout';
import type { FarmElement, JournalEntry, ResourceKey } from '../types';
import { CAVE_ART, CAVE_ICON_DEFAULT_SIZE } from '../scenes/iso/zoneIcons';
import { IconPicker } from './IconPicker';
import { NumberField, ProgressBar, RuneBadge, Slider } from './ui';

/** Блок плана летописи: прогресс, стоимость шага, шаг вперёд. */
function PlanBlock({ plan }: { plan: JournalEntry }) {
  const treasures = useGameStore((s) => s.data.treasures);
  const buildPlanStep = useGameStore((s) => s.buildPlanStep);
  const changeEntryProgress = useGameStore((s) => s.changeEntryProgress);
  const setEntryCost = useGameStore((s) => s.setEntryCost);
  const showToast = useGameStore((s) => s.showToast);

  const percent = planPercent(plan);
  const cost = plan.costPerStep ?? 0;
  const complete = percent >= 100;
  const affordable = treasures >= cost;

  return (
    <section className="panel-section project-block">
      <h3 className="section-title">
        Строительство <span className="section-note">{planStage(percent)}</span>
      </h3>

      <ProgressBar current={Math.round(percent / 10)} steps={10} />

      <div className="panel-actions plan-step-actions">
        <button
          type="button"
          className="btn btn-small"
          disabled={percent <= 0}
          onClick={() => changeEntryProgress(plan.id, -10)}
        >
          −10%
        </button>
        <button
          type="button"
          className="btn btn-small"
          disabled={complete}
          onClick={() => changeEntryProgress(plan.id, 10)}
        >
          +10%
        </button>
      </div>

      <NumberField
        label="Сокровищ за шаг"
        value={cost}
        min={0}
        max={9999}
        step={5}
        onChange={(value) => setEntryCost(plan.id, value)}
      />

      <div className="panel-actions">
        <button
          type="button"
          className="btn btn-primary btn-wide"
          disabled={complete || !affordable}
          onClick={() => {
            const result = buildPlanStep(plan.id);
            showToast(result.message, result.tone ?? (result.ok ? 'success' : 'error'));
          }}
        >
          {complete ? 'Проект завершён' : `Шаг вперёд · −${cost} сокровищ`}
        </button>
      </div>

      {!complete && !affordable ? (
        <p className="hint">Не хватает сокровищ: нужно {cost}.</p>
      ) : null}
      <p className="hint">Готовность {percent}% · шаг {cost} сокровищ.</p>
    </section>
  );
}

function FarmDetails({ element }: { element: FarmElement }) {
  const mutate = useGameStore((s) => s.mutate);
  const setFarmCount = useGameStore((s) => s.setFarmCount);
  const setFarmOutput = useGameStore((s) => s.setFarmOutput);
  const setFarmArea = useGameStore((s) => s.setFarmArea);
  const removeFarmElement = useGameStore((s) => s.removeFarmElement);
  const setScreen = useGameStore((s) => s.setScreen);
  const closeSelection = useGameStore((s) => s.closeSelection);
  const showToast = useGameStore((s) => s.showToast);
  const resources = useGameStore((s) => s.data.resources);
  const [addKey, setAddKey] = useState('');

  const products = Object.keys(element.outputPerDay) as ResourceKey[];
  const meta = resourceByKey(resources);
  const available = resources.filter((item) => !(item.key in element.outputPerDay));
  const dailyTotal = products.reduce(
    (sum, key) => sum + (element.outputPerDay[key] ?? 0),
    0,
  );
  const area = clampFarmArea(element.area);

  const removeProduct = (key: ResourceKey) => {
    mutate((data) => ({
      ...data,
      farm: data.farm.map((item) => {
        if (item.id !== element.id) return item;
        const next = { ...item.outputPerDay };
        delete next[key];
        return { ...item, outputPerDay: next };
      }),
    }));
  };

  return (
    <>
      <p className="panel-description">{element.note ?? 'Элемент фермы поселения.'}</p>

      <section className="panel-section">
        <h3 className="section-title">Поголовье</h3>
        <NumberField
          label={element.countLabel}
          value={element.count}
          min={0}
          max={999}
          onChange={(value) => setFarmCount(element.id, value)}
        />
        <Slider
          value={element.count}
          min={0}
          max={Math.max(20, element.count * 2)}
          onChange={(value) => setFarmCount(element.id, value)}
        />
      </section>

      <section className="panel-section">
        <h3 className="section-title">Размер зоны</h3>
        <p className="hint">
          Перетаскивайте зону по сетке фермы, тяните бирюзовую ручку, чтобы изменить размер.
        </p>
        <div className="panel-row">
          <NumberField
            label="Ширина"
            value={area.w}
            min={FARM_AREA_MIN}
            max={FARM_AREA_MAX_W}
            onChange={(value) => setFarmArea(element.id, { ...area, w: value })}
          />
          <NumberField
            label="Высота"
            value={area.h}
            min={FARM_AREA_MIN}
            max={FARM_AREA_MAX_H}
            onChange={(value) => setFarmArea(element.id, { ...area, h: value })}
          />
        </div>
        <div className="panel-actions">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => {
              if (window.confirm(`Удалить «${element.title}» с фермы?`)) {
                removeFarmElement(element.id);
                closeSelection();
                showToast('Зона удалена', 'warn');
              }
            }}
          >
            Удалить зону
          </button>
        </div>
      </section>

      <section className="panel-section">
        <h3 className="section-title">
          Продукция за день <span className="section-note">{dailyTotal} ед.</span>
        </h3>

        <div className="output-list">
          {products.map((key) => {
            const info = meta[key];
            const value = element.outputPerDay[key] ?? 0;
            return (
              <div key={key} className="output-row">
                <span className="output-name">
                  <span className="output-rune">{info?.rune ?? '•'}</span>
                  {info?.label ?? key}
                </span>
                <NumberField
                  value={value}
                  min={0}
                  max={999}
                  compact
                  onChange={(next) => setFarmOutput(element.id, key, next)}
                />
                <button
                  type="button"
                  className="icon-btn icon-btn-small"
                  onClick={() => removeProduct(key)}
                  aria-label={`Убрать ${info?.label ?? key}`}
                  title="Убрать продукт"
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>

        {available.length > 0 ? (
          <select
            className="field-input"
            value={addKey}
            onChange={(event) => {
              const key = event.target.value as ResourceKey;
              setAddKey('');
              if (!key) return;
              mutate((data) => ({
                ...data,
                farm: data.farm.map((item) =>
                  item.id === element.id
                    ? { ...item, outputPerDay: { ...item.outputPerDay, [key]: 1 } }
                    : item,
                ),
              }));
            }}
          >
            <option value="">+ Добавить продукт</option>
            {available.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        ) : null}

        <p className="hint">
          За неделю: {dailyTotal * 7} ед. Начисление в амбар — при смене дня или недели.
        </p>
      </section>

      {element.darkness ? (
        <p className="panel-note">Грибам нужен полумрак: делянка в тени скалы.</p>
      ) : null}

      <button
        type="button"
        className="btn btn-ghost btn-wide"
        onClick={() => setScreen('farm')}
      >
        Открыть ферму целиком
      </button>
    </>
  );
}

export function SidePanel() {
  const selection = useGameStore((s) => s.selection);
  const data = useGameStore((s) => s.data);
  const closeSelection = useGameStore((s) => s.closeSelection);
  const setScreen = useGameStore((s) => s.setScreen);
  const setCavePinned = useGameStore((s) => s.setCavePinned);
  const resetCaveLayout = useGameStore((s) => s.resetCaveLayout);
  const setCaveIcon = useGameStore((s) => s.setCaveIcon);
  const touchStart = useRef<number | null>(null);
  const panelRef = useRef<HTMLElement>(null);

  // Панель закрывается по клику вне её области и по Escape.
  useEffect(() => {
    if (!selection) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || panelRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('.iso-obj')) return;
      closeSelection();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSelection();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [selection, closeSelection]);

  if (!selection) return null;

  const cave = selection.type === 'cave' ? data.cave.find((item) => item.id === selection.id) : null;
  const farmElement =
    selection.type === 'farm' ? data.farm.find((item) => item.id === selection.id) : null;
  const plan = cave?.projectId ? planById(data.entries, cave.projectId) : undefined;

  if (!cave && !farmElement) return null;

  const rune = cave?.rune ?? 'ᚠ';
  const title = cave?.title ?? farmElement?.title ?? '';
  const subtitle =
    cave?.subtitle ?? (farmElement ? 'Элемент фермы' : '');

  return (
    <aside
      ref={panelRef}
      className="side-panel stone-frame"
      role="dialog"
      aria-label={title}
      onTouchStart={(event) => {
        touchStart.current = event.touches[0].clientY;
      }}
      onTouchEnd={(event) => {
        if (touchStart.current !== null && event.changedTouches[0].clientY - touchStart.current > 70) {
          closeSelection();
        }
        touchStart.current = null;
      }}
    >
      <div className="sheet-handle" aria-hidden="true" />

      <header className="panel-head">
        <RuneBadge rune={rune} tone={cave?.farmEntry ? 'teal' : undefined} />
        <div className="panel-title">
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
        </div>
        <button type="button" className="icon-btn" onClick={closeSelection} aria-label="Закрыть">
          ✕
        </button>
      </header>

      <div className="panel-body">
        {cave ? <p className="panel-description">{cave.description}</p> : null}

        {cave?.stats?.length ? (
          <div className="stat-grid">
            {cave.stats.map((stat) => (
              <div key={stat.label} className="stat-cell">
                <small>{stat.label}</small>
                <b>{stat.value}</b>
              </div>
            ))}
          </div>
        ) : null}

        {cave ? (
          <section className="panel-section">
            <h3 className="section-title">Значок постройки</h3>
            <p className="hint">
              Выберите готовый значок или загрузите своё изображение, настройте размер и поворот.
            </p>
            <IconPicker
              value={data.caveIcons[cave.id]}
              fallback={CAVE_ART[cave.id]?.icon ?? 'hall'}
              defaultSize={CAVE_ICON_DEFAULT_SIZE}
              onChange={(icon) => setCaveIcon(cave.id, icon)}
            />
          </section>
        ) : null}

        {cave ? (
          <section className="panel-section">
            <h3 className="section-title">Расположение</h3>
            <p className="hint">
              Клик открывает эту панель, перетаскивание двигает постройку по картине. Закреплённая
              постройка остаётся на месте.
            </p>
            <div className="panel-actions">
              <button
                type="button"
                className="btn btn-small"
                onClick={() => setCavePinned(cave.id, !data.caveLayout[cave.id]?.pinned)}
              >
                {data.caveLayout[cave.id]?.pinned ? 'Открепить' : 'Закрепить'}
              </button>
              <button type="button" className="btn btn-ghost btn-small" onClick={resetCaveLayout}>
                Сбросить все
              </button>
            </div>
          </section>
        ) : null}

        {farmElement ? <FarmDetails element={farmElement} /> : null}

        {plan ? <PlanBlock plan={plan} /> : null}

        {cave?.farmEntry ? (
          <button
            type="button"
            className="btn btn-primary btn-wide"
            onClick={() => setScreen('farm')}
          >
            Войти на ферму
          </button>
        ) : null}
      </div>
    </aside>
  );
}
