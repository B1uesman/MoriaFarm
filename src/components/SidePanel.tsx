import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store';
import { RESOURCES, RESOURCE_BY_KEY, projectPercent, projectStage } from '../data';
import type { FarmElement, Project, ResourceKey } from '../types';
import { CAVE_ART, CAVE_ICON_DEFAULT_SIZE, PROJECT_ICON_FALLBACK } from '../scenes/iso/zoneIcons';
import { IconPicker } from './IconPicker';
import { NumberField, ProgressBar, RuneBadge, Slider } from './ui';

function ProjectBlock({ project }: { project: Project }) {
  const treasures = useGameStore((s) => s.data.treasures);
  const updateProject = useGameStore((s) => s.updateProject);
  const setProjectStep = useGameStore((s) => s.setProjectStep);
  const buildNextStep = useGameStore((s) => s.buildNextStep);
  const showToast = useGameStore((s) => s.showToast);

  const complete = project.currentStep >= project.steps;
  const affordable = treasures >= project.costPerStep;

  return (
    <section className="panel-section project-block">
      <h3 className="section-title">
        Строительство <span className="section-note">{projectStage(project)}</span>
      </h3>

      <ProgressBar current={project.currentStep} steps={project.steps} />

      <Slider
        label="Текущий шаг"
        value={project.currentStep}
        min={0}
        max={project.steps}
        onChange={(value) => setProjectStep(project.id, value)}
      />

      <div className="panel-row">
        <NumberField
          label="Всего шагов"
          value={project.steps}
          min={1}
          max={60}
          onChange={(value) => updateProject(project.id, { steps: value })}
        />
        <NumberField
          label="Сокровищ за шаг"
          value={project.costPerStep}
          min={0}
          max={9999}
          step={5}
          onChange={(value) => updateProject(project.id, { costPerStep: value })}
        />
      </div>

      <div className="panel-actions">
        <button
          type="button"
          className="btn btn-primary btn-wide"
          disabled={complete || !affordable}
          onClick={() => {
            const result = buildNextStep(project.id);
            showToast(result.message, result.ok ? 'success' : 'error');
          }}
        >
          {complete
            ? 'Проект завершён'
            : `Шаг вперёд · −${project.costPerStep} сокровищ`}
        </button>
        <button
          type="button"
          className="btn btn-small"
          disabled={project.currentStep === 0}
          onClick={() => setProjectStep(project.id, project.currentStep - 1)}
          title="Откатить шаг без возврата сокровищ"
        >
          −1 шаг
        </button>
      </div>

      {!complete && !affordable ? (
        <p className="hint">Не хватает сокровищ: нужно {project.costPerStep}.</p>
      ) : null}
      <p className="hint">Готовность {projectPercent(project)}% · шаг {project.costPerStep} сокровищ.</p>
    </section>
  );
}

function FarmDetails({ element }: { element: FarmElement }) {
  const mutate = useGameStore((s) => s.mutate);
  const setFarmCount = useGameStore((s) => s.setFarmCount);
  const setFarmOutput = useGameStore((s) => s.setFarmOutput);
  const setScreen = useGameStore((s) => s.setScreen);
  const [addKey, setAddKey] = useState('');

  const products = Object.keys(element.outputPerDay) as ResourceKey[];
  const available = RESOURCES.filter((item) => !(item.key in element.outputPerDay));
  const dailyTotal = products.reduce(
    (sum, key) => sum + (element.outputPerDay[key] ?? 0),
    0,
  );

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
        <h3 className="section-title">
          Продукция за день <span className="section-note">{dailyTotal} ед.</span>
        </h3>

        <div className="output-list">
          {products.map((key) => {
            const meta = RESOURCE_BY_KEY[key];
            const value = element.outputPerDay[key] ?? 0;
            return (
              <div key={key} className="output-row">
                <span className="output-name">
                  <span className="output-rune">{meta.rune}</span>
                  {meta.label}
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
                  aria-label={`Убрать ${meta.label}`}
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
  const setProjectIcon = useGameStore((s) => s.setProjectIcon);
  const touchStart = useRef<number | null>(null);
  const panelRef = useRef<HTMLElement>(null);

  // Панель закрывается по клику вне её области и по Escape.
  useEffect(() => {
    if (!selection) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || panelRef.current?.contains(target)) return;
      // Клик по объекту сцены не закрывает панель: так удобнее перетаскивать,
      // а выбор другого объекта сам обновит содержимое панели.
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
  const directProject =
    selection.type === 'project' ? data.projects.find((item) => item.id === selection.id) : null;
  const project = directProject ?? (cave?.projectId
    ? data.projects.find((item) => item.id === cave.projectId) ?? null
    : null);

  if (!cave && !farmElement && !directProject) return null;

  const rune = cave?.rune ?? (farmElement ? 'ᚠ' : 'ᛊ');
  const title = cave?.title ?? farmElement?.title ?? directProject?.title ?? '';
  const subtitle =
    cave?.subtitle ?? (farmElement ? 'Элемент фермы' : directProject ? projectStage(directProject) : '');

  // У проектов значок хранится в общей раскладке: ферма — под ключом farm-project.
  const projectLayoutKey = directProject
    ? directProject.id === 'farm'
      ? 'farm-project'
      : directProject.id
    : null;
  const projectPlacement = projectLayoutKey ? data.caveLayout[projectLayoutKey] : undefined;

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

        {project ? (
          <>
            {directProject ? (
              <p className="panel-description">{directProject.description}</p>
            ) : null}
            {directProject && (directProject.custom || directProject.id === 'farm') ? (
              <section className="panel-section">
                <h3 className="section-title">Значок проекта</h3>
                <p className="hint">
                  Значок показывается на карте пещеры и на ферме. Можно загрузить свой, изменить
                  размер и повернуть.
                </p>
                <IconPicker
                  value={directProject.icon}
                  fallback={PROJECT_ICON_FALLBACK[directProject.category] ?? 'smithy'}
                  defaultSize={CAVE_ICON_DEFAULT_SIZE}
                  onChange={(icon) => setProjectIcon(directProject.id, icon)}
                />
              </section>
            ) : null}
            {directProject && projectLayoutKey ? (
              <section className="panel-section">
                <h3 className="section-title">Расположение</h3>
                <p className="hint">
                  Значок можно перетащить в любое место карты. Закреплённый значок остаётся на
                  месте.
                </p>
                <div className="panel-actions">
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => setCavePinned(projectLayoutKey, !projectPlacement?.pinned)}
                  >
                    {projectPlacement?.pinned ? 'Открепить' : 'Закрепить'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={resetCaveLayout}
                  >
                    Сбросить все
                  </button>
                </div>
              </section>
            ) : null}
            <ProjectBlock project={project} />
          </>
        ) : null}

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
