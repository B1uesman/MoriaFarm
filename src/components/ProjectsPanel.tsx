import { useState } from 'react';
import { useGameStore } from '../store';
import { projectPercent, projectStage } from '../data';
import type { IconConfig, ProjectCategory } from '../types';
import { PROJECT_ICON_FALLBACK } from '../scenes/iso/zoneIcons';
import { SceneIcon } from '../scenes/iso/SceneIcon';
import { IconPicker } from './IconPicker';
import { Modal, NumberField, ProgressBar } from './ui';

const CATEGORY_LABEL: Record<ProjectCategory, string> = {
  farm: 'Ферма',
  smithy: 'Кузница',
  barricades: 'Баррикады',
  fortifications: 'Укрепления',
  light: 'Освещение',
  custom: 'Свой проект',
};

export function ProjectsPanel() {
  const open = useGameStore((s) => s.projectsOpen);
  const setProjectsOpen = useGameStore((s) => s.setProjectsOpen);
  const projects = useGameStore((s) => s.data.projects);
  const treasures = useGameStore((s) => s.data.treasures);
  const select = useGameStore((s) => s.select);
  const buildNextStep = useGameStore((s) => s.buildNextStep);
  const addProject = useGameStore((s) => s.addProject);
  const showToast = useGameStore((s) => s.showToast);

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState(5);
  const [cost, setCost] = useState(30);
  const [category, setCategory] = useState<ProjectCategory>('custom');
  const [icon, setIcon] = useState<IconConfig | null>(null);

  const submit = () => {
    if (!title.trim()) {
      showToast('Укажите название проекта', 'warn');
      return;
    }
    const id = addProject({
      title,
      description,
      steps,
      costPerStep: cost,
      category,
      icon: icon ?? undefined,
    });
    showToast('Проект добавлен на карту пещеры', 'success');
    setFormOpen(false);
    setTitle('');
    setDescription('');
    setSteps(5);
    setCost(30);
    setCategory('custom');
    setIcon(null);
    select({ type: 'project', id });
  };

  return (
    <Modal
      open={open}
      title="Проекты поселения"
      subtitle={`Сокровищ в казне: ${treasures}`}
      onClose={() => setProjectsOpen(false)}
      wide
    >
      <div className="project-list">
        {projects.map((project) => {
          const complete = project.currentStep >= project.steps;
          const affordable = treasures >= project.costPerStep;
          return (
            <article key={project.id} className={`project-card${complete ? ' is-complete' : ''}`}>
              <header>
                <div className="project-card-head">
                  <span className="project-card-icon" aria-hidden="true">
                    {/* Запас по краям: повёрнутый значок не должен обрезаться. */}
                    <svg viewBox="-110 -112 220 232">
                      <SceneIcon
                        icon={project.icon}
                        fallback={PROJECT_ICON_FALLBACK[project.category] ?? 'smithy'}
                        defaultSize={90}
                      />
                    </svg>
                  </span>
                  <div>
                    <h3>{project.title}</h3>
                    <p className="muted">
                      {CATEGORY_LABEL[project.category]} · {projectStage(project)}
                    </p>
                  </div>
                </div>
                <span className="project-percent">{projectPercent(project)}%</span>
              </header>

              <ProgressBar current={project.currentStep} steps={project.steps} />

              <div className="project-card-foot">
                <span className="muted">
                  {complete ? 'Готово' : `Шаг: ${project.costPerStep} сокровищ`}
                </span>
                <span className="project-card-actions">
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => select({ type: 'project', id: project.id })}
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    className="btn btn-small btn-primary"
                    disabled={complete || !affordable}
                    onClick={() => {
                      const result = buildNextStep(project.id);
                      showToast(result.message, result.ok ? 'success' : 'error');
                    }}
                  >
                    Шаг вперёд
                  </button>
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="project-create">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setFormOpen(!formOpen)}
          aria-expanded={formOpen}
        >
          {formOpen ? 'Свернуть форму' : '+ Новый проект'}
        </button>

        {formOpen ? (
          <div className="project-form stone-frame">
            <label className="field">
              <span className="field-label">Название</span>
              <input
                className="field-input field-input-wide"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Например: Пивоварня"
              />
            </label>

            <label className="field">
              <span className="field-label">Описание</span>
              <textarea
                className="field-input field-input-wide field-textarea"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Что строим и зачем"
                rows={3}
              />
            </label>

            <div className="project-form-row">
              <NumberField label="Шагов" value={steps} onChange={setSteps} min={1} max={60} />
              <NumberField
                label="Сокровищ за шаг"
                value={cost}
                onChange={setCost}
                min={0}
                max={9999}
                step={5}
              />
              <label className="field">
                <span className="field-label">Категория</span>
                <select
                  className="field-input"
                  value={category}
                  onChange={(event) => setCategory(event.target.value as ProjectCategory)}
                >
                  {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="project-form-icon">
              <span className="field-label">Значок на карте</span>
              <IconPicker
                value={icon ?? undefined}
                fallback={PROJECT_ICON_FALLBACK[category] ?? 'smithy'}
                defaultSize={190}
                onChange={setIcon}
                compact
              />
            </div>

            <div className="project-form-actions">
              <button type="button" className="btn btn-primary" onClick={submit}>
                Добавить проект
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
