import { useState } from 'react';
import { useGameStore } from '../store';
import { planPercent, planStage } from '../data';
import { formatFull } from '../lib/shire';
import { Modal, NumberField, ProgressBar } from './ui';

export function ProjectsPanel() {
  const open = useGameStore((s) => s.projectsOpen);
  const setProjectsOpen = useGameStore((s) => s.setProjectsOpen);
  const setScreen = useGameStore((s) => s.setScreen);
  const entries = useGameStore((s) => s.data.entries);
  const treasures = useGameStore((s) => s.data.treasures);
  const current = useGameStore((s) => s.data.calendar.current);
  const buildPlanStep = useGameStore((s) => s.buildPlanStep);
  const changeEntryProgress = useGameStore((s) => s.changeEntryProgress);
  const addEntry = useGameStore((s) => s.addEntry);
  const showToast = useGameStore((s) => s.showToast);

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cost, setCost] = useState(30);

  const plans = entries
    .filter((entry) => entry.type === 'plan')
    .sort((a, b) => a.dateAbs - b.dateAbs);

  const submit = () => {
    if (!title.trim()) {
      showToast('Укажите название проекта', 'warn');
      return;
    }
    addEntry({ title, text: description, type: 'plan', dateAbs: current, progress: 0, costPerStep: cost });
    showToast('Проект добавлен в летопись', 'success');
    setFormOpen(false);
    setTitle('');
    setDescription('');
    setCost(30);
  };

  return (
    <Modal
      open={open}
      title="Проекты поселения"
      subtitle={`Сокровищ в казне: ${treasures} · планы ведутся в летописи`}
      onClose={() => setProjectsOpen(false)}
      wide
    >
      <div className="project-list">
        {plans.map((plan) => {
          const percent = planPercent(plan);
          const cost = plan.costPerStep ?? 0;
          const complete = percent >= 100;
          const affordable = treasures >= cost;
          return (
            <article key={plan.id} className={`project-card${complete ? ' is-complete' : ''}`}>
              <header>
                <div className="project-card-head">
                  <span className="project-card-icon" aria-hidden="true">
                    ᛊ
                  </span>
                  <div>
                    <h3>{plan.title}</h3>
                    <p className="muted">
                      {planStage(percent)} · {formatFull(plan.dateAbs)}
                      {plan.dateAbs < current ? ' · просрочен' : plan.dateAbs === current ? ' · сегодня' : ''}
                    </p>
                  </div>
                </div>
                <span className="project-percent">{percent}%</span>
              </header>

              <ProgressBar current={Math.round(percent / 10)} steps={10} />

              <div className="project-card-foot">
                <span className="muted">
                  {complete ? 'Готово' : `Шаг: ${cost} сокровищ`}
                </span>
                <span className="project-card-actions">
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
                  <button
                    type="button"
                    className="btn btn-small btn-primary"
                    disabled={complete || !affordable}
                    onClick={() => {
                      const result = buildPlanStep(plan.id);
                      showToast(result.message, result.tone ?? (result.ok ? 'success' : 'error'));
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
              <NumberField
                label="Сокровищ за шаг"
                value={cost}
                onChange={setCost}
                min={0}
                max={9999}
                step={5}
              />
            </div>

            <div className="project-form-actions">
              <button type="button" className="btn btn-primary" onClick={submit}>
                Добавить проект
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setProjectsOpen(false);
                  setScreen('chronicle');
                }}
              >
                Открыть летопись
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
