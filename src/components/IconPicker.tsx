import { useRef, useState } from 'react';
import {
  clampIconRotation,
  clampIconSize,
  fileToIconDataUrl,
  ICON_ROTATION_DEFAULT,
  ICON_ROTATION_MAX,
  ICON_ROTATION_MIN,
  ICON_SIZE_MAX,
  ICON_SIZE_MIN,
} from '../lib/iconFile';
import { useGameStore } from '../store';
import type { IconConfig } from '../types';
import { GameIcon } from '../scenes/iso/icons';
import { GAME_ICONS, type GameIconName } from '../scenes/iso/icon-data';
import { SceneIcon } from '../scenes/iso/SceneIcon';
import { Slider } from './ui';

const PRESETS = Object.keys(GAME_ICONS) as GameIconName[];
/** Шаг быстрых кнопок поворота. */
const ROTATION_STEP = 15;

interface IconPickerProps {
  value?: IconConfig;
  fallback: GameIconName;
  defaultSize?: number;
  onChange: (icon: IconConfig | null) => void;
  compact?: boolean;
}

/**
 * Выбор значка: готовый набор, загрузка своего изображения, размер и поворот.
 * Загруженный файл сжимается до безопасного для синхронизации размера.
 * Размер и поворот сохраняются при смене пресета или загрузке нового файла.
 */
export function IconPicker({
  value,
  fallback,
  defaultSize = 190,
  onChange,
  compact = false,
}: IconPickerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const showToast = useGameStore((s) => s.showToast);
  const currentSize = clampIconSize(value?.size, defaultSize);
  const currentRotation = clampIconRotation(value?.rotation);

  /** Собирает новый значок, сохраняя текущие размер и поворот. */
  const apply = (patch: Partial<IconConfig>) => {
    onChange({
      kind: value?.kind ?? 'preset',
      value: value?.value ?? fallback,
      size: currentSize,
      rotation: currentRotation,
      ...patch,
    });
  };

  const rotateBy = (delta: number) => {
    apply({ rotation: clampIconRotation(currentRotation + delta) });
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await fileToIconDataUrl(file);
      apply({ kind: 'custom', value: dataUrl });
      showToast('Значок загружен', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Не удалось загрузить значок', 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className={`icon-picker${compact ? ' icon-picker-compact' : ''}`}>
      <div className="icon-picker-head">
        <div className="icon-picker-preview">
          {/* Запас по краям: повёрнутый значок не должен обрезаться. */}
          <svg viewBox="-115 -118 230 240" aria-hidden="true">
            <SceneIcon icon={value} fallback={fallback} defaultSize={130} />
          </svg>
        </div>
        <div className="icon-picker-actions">
          <button
            type="button"
            className="btn btn-small"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {busy ? 'Загрузка…' : 'Загрузить свой'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => onChange(null)}
            disabled={!value}
          >
            Сбросить
          </button>
          <span className="hint">PNG, JPG или SVG, до 8 МБ. Файл сжимается автоматически.</span>
        </div>
      </div>

      <div className="icon-presets" role="group" aria-label="Готовые значки">
        {PRESETS.map((name) => {
          const active = value?.kind === 'preset' && value.value === name;
          return (
            <button
              key={name}
              type="button"
              className={`icon-preset${active ? ' is-active' : ''}`}
              onClick={() => apply({ kind: 'preset', value: name })}
              title={name}
              aria-pressed={active}
            >
              <GameIcon name={name} size={34} />
            </button>
          );
        })}
      </div>

      <Slider
        label="Размер значка"
        value={currentSize}
        min={ICON_SIZE_MIN}
        max={ICON_SIZE_MAX}
        onChange={(size) => apply({ size })}
      />

      <Slider
        label={`Поворот значка · ${currentRotation}°`}
        value={currentRotation}
        min={ICON_ROTATION_MIN}
        max={ICON_ROTATION_MAX}
        onChange={(rotation) => apply({ rotation })}
      />

      <div className="icon-rotation-actions">
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => rotateBy(-ROTATION_STEP)}
          aria-label={`Повернуть на ${ROTATION_STEP} градусов против часовой стрелки`}
        >
          −{ROTATION_STEP}°
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => rotateBy(ROTATION_STEP)}
          aria-label={`Повернуть на ${ROTATION_STEP} градусов по часовой стрелке`}
        >
          +{ROTATION_STEP}°
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => apply({ rotation: ICON_ROTATION_DEFAULT })}
          disabled={currentRotation === ICON_ROTATION_DEFAULT}
        >
          Сбросить поворот
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />
    </div>
  );
}
