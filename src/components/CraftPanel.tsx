import { useGameStore } from '../store';
import { resourceByKey } from '../data';
import type { ResourceKey } from '../types';
import { Modal, NumberField } from './ui';

/** Сколько замесов можно сделать при текущем запасе амбара. */
function affordableTimes(
  inputs: Array<{ key: ResourceKey; amount: number }>,
  barn: Record<ResourceKey, number>,
): number {
  if (!inputs.length) return 0;
  let times = Infinity;
  for (const slot of inputs) {
    if (slot.amount <= 0) continue;
    times = Math.min(times, Math.floor((barn[slot.key] ?? 0) / slot.amount));
  }
  return Number.isFinite(times) ? Math.max(0, times) : 0;
}

export function CraftPanel() {
  const open = useGameStore((s) => s.craftOpen);
  const setCraftOpen = useGameStore((s) => s.setCraftOpen);
  const data = useGameStore((s) => s.data);
  const craft = useGameStore((s) => s.craft);
  const setRecipeSlot = useGameStore((s) => s.setRecipeSlot);
  const setRecipeSlotAmount = useGameStore((s) => s.setRecipeSlotAmount);
  const addRecipeSlot = useGameStore((s) => s.addRecipeSlot);
  const removeRecipeSlot = useGameStore((s) => s.removeRecipeSlot);
  const setRecipeOutput = useGameStore((s) => s.setRecipeOutput);
  const setPeasants = useGameStore((s) => s.setPeasants);
  const showToast = useGameStore((s) => s.showToast);

  const recipe = data.craftRecipe;
  const meta = resourceByKey(data.resources);
  const maxTimes = affordableTimes(recipe.inputs, data.barn);
  const stock = data.provisions.stock;
  const party = Math.max(1, data.provisions.partySize);
  const stockDays = Math.floor(stock / party);

  const doCraft = (times: number) => {
    const result = craft(times);
    showToast(result.message, result.tone ?? (result.ok ? 'success' : 'warn'));
  };

  return (
    <Modal
      open={open}
      title="Кухня · Крафт пайков"
      subtitle={`На складе пайков: ${stock} · на ${stockDays} дн.`}
      onClose={() => setCraftOpen(false)}
      wide
    >
      <div className="craft-intro">
        <p className="muted">
          Пайки готовят работники поселения: <b>{data.peasants}</b>. Каждый замес расходует продукты
          из амбара и пополняет счёт провизии отряда. Рецепт можно менять.
        </p>
        <NumberField
          label="Работников"
          value={data.peasants}
          min={0}
          max={999}
          compact
          onChange={setPeasants}
        />
      </div>

      <section className="panel-section">
        <h3 className="section-title">
          Рецепт одного замеса <span className="section-note">выход: {recipe.output} паёк(ов)</span>
        </h3>

        <div className="recipe-grid">
          {recipe.inputs.map((slot, index) => {
            const have = data.barn[slot.key] ?? 0;
            const need = slot.amount;
            const enough = have >= need;
            return (
              <div key={`${slot.key}-${index}`} className="recipe-row">
                <select
                  className="field-input"
                  value={slot.key}
                  aria-label="Продукт рецепта"
                  onChange={(event) => setRecipeSlot(index, event.target.value as ResourceKey)}
                >
                  {data.resources.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.rune} {item.label}
                    </option>
                  ))}
                </select>
                <NumberField
                  value={slot.amount}
                  min={1}
                  max={999}
                  compact
                  onChange={(value) => setRecipeSlotAmount(index, value)}
                />
                <span className={`recipe-stock${enough ? '' : ' is-short'}`}>
                  {meta[slot.key]?.short ? `${have} ${meta[slot.key].short}` : have}
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-small"
                  aria-label="Убрать продукт"
                  onClick={() => removeRecipeSlot(index)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>

        <div className="craft-toolbar">
          <button type="button" className="btn btn-ghost btn-small" onClick={addRecipeSlot}>
            + Добавить продукт
          </button>
          <NumberField
            label="Выход пайков за замес"
            value={recipe.output}
            min={1}
            max={999}
            compact
            onChange={setRecipeOutput}
          />
        </div>
      </section>

      <section className="panel-section">
        <h3 className="section-title">Заготовка</h3>
        <p className="hint">
          Доступно замесов: <b>{maxTimes}</b> (по запасу амбара). Пайки зачисляются на счёт провизии.
        </p>
        <div className="craft-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={maxTimes < 1}
            onClick={() => doCraft(1)}
          >
            Крафтить 1
          </button>
          <button
            type="button"
            className="btn"
            disabled={maxTimes < 5}
            onClick={() => doCraft(5)}
          >
            Крафтить 5
          </button>
          <button
            type="button"
            className="btn"
            disabled={maxTimes < 10}
            onClick={() => doCraft(10)}
          >
            Крафтить 10
          </button>
          <button
            type="button"
            className="btn"
            disabled={maxTimes < 1}
            onClick={() => doCraft(maxTimes)}
          >
            Всё ({maxTimes})
          </button>
        </div>
      </section>

      <h3 className="section-title">Последние замесы</h3>
      {data.craftLog.length === 0 ? (
        <p className="muted">Пайков ещё не готовили. Наберите продуктов на ферме и вернитесь на кухню.</p>
      ) : (
        <ul className="craft-log">
          {data.craftLog.map((entry) => (
            <li key={entry.id}>
              <span className="log-label">День {entry.day}</span>
              <span className="log-items">
                {Object.entries(entry.items).map(([key, value]) => (
                  <span key={key} className="log-chip">
                    {meta[key]?.rune} −{value}
                  </span>
                ))}
                <span className="log-chip log-chip-gold">🥖 +{entry.made}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
