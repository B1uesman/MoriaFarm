import { useGameStore } from '../store';
import { RESOURCES } from '../data';
import { Modal } from './ui';

export function BarnPanel() {
  const open = useGameStore((s) => s.barnOpen);
  const barn = useGameStore((s) => s.data.barn);
  const log = useGameStore((s) => s.data.barnLog);
  const setBarnOpen = useGameStore((s) => s.setBarnOpen);

  const total = RESOURCES.reduce((sum, item) => sum + (barn[item.key] ?? 0), 0);

  return (
    <Modal
      open={open}
      title="Амбар"
      subtitle={`Всего единиц: ${total}`}
      onClose={() => setBarnOpen(false)}
      wide
    >
      <div className="barn-grid">
        {RESOURCES.map((item) => {
          const amount = barn[item.key] ?? 0;
          return (
            <div key={item.key} className={`barn-card${amount > 0 ? '' : ' is-empty'}`}>
              <span className="barn-rune">{item.rune}</span>
              <span className="barn-label">{item.label}</span>
              <span className="barn-value">
                {amount}
                <small>{item.short}</small>
              </span>
            </div>
          );
        })}
      </div>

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
                  const meta = RESOURCES.find((item) => item.key === key);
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
