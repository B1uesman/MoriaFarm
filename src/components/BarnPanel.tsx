import { useState } from 'react';
import { useGameStore } from '../store';
import type { ResourceKey } from '../types';
import { Modal, NumberField } from './ui';

function ResourceManager() {
  const resources = useGameStore((s) => s.data.resources);
  const addResource = useGameStore((s) => s.addResource);
  const updateResource = useGameStore((s) => s.updateResource);
  const removeResource = useGameStore((s) => s.removeResource);
  const showToast = useGameStore((s) => s.showToast);

  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [rune, setRune] = useState('');
  const [short, setShort] = useState('');

  const submit = () => {
    if (!label.trim()) {
      showToast('Укажите название продукта', 'warn');
      return;
    }
    const key = addResource({ label, rune, short });
    if (!key) {
      showToast('Не удалось добавить продукт', 'error');
      return;
    }
    setLabel('');
    setRune('');
    setShort('');
    showToast('Продукт добавлен', 'success');
  };

  return (
    <section className="panel-section resource-manager">
      <h3 className="section-title">
        Продукты <span className="section-note">{resources.length}</span>
      </h3>

      <button
        type="button"
        className="btn btn-ghost btn-small"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {open ? 'Свернуть список' : 'Редактировать список продуктов'}
      </button>

      {open ? (
        <>
          <div className="resource-list">
            {resources.map((item) => (
              <div key={item.key} className="resource-row">
                <input
                  className="field-input resource-rune"
                  value={item.rune}
                  maxLength={2}
                  aria-label="Руна"
                  onChange={(event) => updateResource(item.key, { rune: event.target.value })}
                />
                <input
                  className="field-input"
                  value={item.label}
                  aria-label="Название"
                  onChange={(event) => updateResource(item.key, { label: event.target.value })}
                />
                <input
                  className="field-input resource-short"
                  value={item.short}
                  aria-label="Единица"
                  placeholder="ед."
                  onChange={(event) => updateResource(item.key, { short: event.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn icon-btn-small"
                  aria-label={`Удалить ${item.label}`}
                  title="Удалить продукт"
                  onClick={() => {
                    const result = removeResource(item.key);
                    showToast(result.message, result.ok ? 'success' : 'error');
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="resource-add">
            <input
              className="field-input resource-rune"
              value={rune}
              maxLength={2}
              placeholder="ᚦ"
              aria-label="Руна нового продукта"
              onChange={(event) => setRune(event.target.value)}
            />
            <input
              className="field-input"
              value={label}
              placeholder="Название продукта"
              aria-label="Название нового продукта"
              onChange={(event) => setLabel(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submit();
              }}
            />
            <input
              className="field-input resource-short"
              value={short}
              placeholder="ед."
              aria-label="Единица нового продукта"
              onChange={(event) => setShort(event.target.value)}
            />
            <button type="button" className="btn btn-small btn-primary" onClick={submit}>
              Добавить
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}

export function BarnPanel() {
  const open = useGameStore((s) => s.barnOpen);
  const barn = useGameStore((s) => s.data.barn);
  const resources = useGameStore((s) => s.data.resources);
  const log = useGameStore((s) => s.data.barnLog);
  const setBarnOpen = useGameStore((s) => s.setBarnOpen);
  const setCraftOpen = useGameStore((s) => s.setCraftOpen);
  const setBarnAmount = useGameStore((s) => s.setBarnAmount);
  const clearBarn = useGameStore((s) => s.clearBarn);

  const total = resources.reduce((sum, item) => sum + (barn[item.key] ?? 0), 0);

  const handleClearBarn = () => {
    if (window.confirm('Обнулить все продукты в амбаре? Журнал поступлений сохранится.')) {
      clearBarn(false);
    }
  };

  const handleClearLog = () => {
    if (window.confirm('Очистить амбар и журнал поступлений?')) {
      clearBarn(true);
    }
  };

  return (
    <Modal
      open={open}
      title="Амбар"
      subtitle={`Всего единиц: ${total}`}
      onClose={() => setBarnOpen(false)}
      wide
    >
      <div className="barn-toolbar">
        <button type="button" className="btn btn-primary btn-small" onClick={() => setCraftOpen(true)}>
          🥖 Кухня · Крафт пайков
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={handleClearBarn}>
          Очистить амбар
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={handleClearLog}>
          Очистить журнал
        </button>
      </div>

      <div className="barn-grid">
        {resources.map((item) => {
          const amount = barn[item.key] ?? 0;
          return (
            <div key={item.key} className={`barn-card${amount > 0 ? '' : ' is-empty'}`}>
              <span className="barn-rune">{item.rune}</span>
              <span className="barn-label">{item.label}</span>
              <NumberField
                value={amount}
                min={0}
                max={999999}
                compact
                onChange={(value) => setBarnAmount(item.key as ResourceKey, value)}
              />
            </div>
          );
        })}
      </div>

      <ResourceManager />

      <h3 className="section-title">Последние поступления</h3>
      {log.length === 0 ? (
        <p className="muted">
          Амбар пуст. Нажмите «След. день» или «След. неделя» — продукция фермы попадёт сюда.
        </p>
      ) : (
        <ul className="barn-log">
          {log.map((entry) => (
            <li key={entry.id}>
              <span className="log-label">{entry.label}</span>
              <span className="log-items">
                {Object.entries(entry.items).map(([key, value]) => {
                  const meta = resources.find((item) => item.key === key);
                  return (
                    <span key={key} className="log-chip">
                      {meta?.rune} +{value}
                    </span>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
