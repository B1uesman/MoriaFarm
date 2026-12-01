import { useRef, type CSSProperties, type ReactNode } from 'react';
import { clampIconRotation, clampIconSize } from '../../lib/iconFile';
import type { IconConfig } from '../../types';
import { GAME_ICONS, type GameIconName } from './icon-data';
import { GameIcon } from './icons';

export function isPresetIcon(value: string): value is GameIconName {
  return Object.prototype.hasOwnProperty.call(GAME_ICONS, value);
}

interface SceneIconProps {
  icon?: IconConfig;
  fallback: GameIconName;
  defaultSize?: number;
  tone?: 'amber' | 'teal';
}

/**
 * Значок постройки на сцене: либо перекрашенный пресет, либо загруженное
 * изображение. В обоих случаях низ значка стоит на якоре, а размер берётся
 * из настроек пользователя.
 *
 * Поворот применяется вокруг точки якоря (низ по центру), поэтому значок
 * разворачивается на месте, а контактная тень под ним остаётся лежать ровно.
 */
export function SceneIcon({ icon, fallback, defaultSize = 190, tone = 'amber' }: SceneIconProps) {
  const size = icon ? clampIconSize(icon.size, defaultSize) : defaultSize;
  const rotation = icon ? clampIconRotation(icon.rotation) : 0;

  // У каждого значка свой ритм «дыхания огня»: разная длительность, сдвиг
  // и пиковая яркость, иначе все подсветки мигали бы синхронно. Значения
  // фиксируются на всё время жизни экземпляра, чтобы не прыгать при
  // перерисовках.
  const flicker = useRef<{ delay: number; duration: number; peak: number } | null>(null);
  if (!flicker.current) {
    flicker.current = {
      delay: -Math.random() * 9,
      duration: 4.2 + Math.random() * 3.8,
      peak: 0.74 + Math.random() * 0.26,
    };
  }
  const emberStyle = {
    '--ember-delay': `${flicker.current.delay}s`,
    '--ember-duration': `${flicker.current.duration}s`,
    '--ember-peak': flicker.current.peak.toFixed(2),
  } as CSSProperties;

  let content: ReactNode;
  if (!icon) {
    content = <GameIcon name={fallback} size={defaultSize} tone={tone} />;
  } else if (icon.kind === 'preset' && isPresetIcon(icon.value)) {
    content = <GameIcon name={icon.value} size={size} tone={tone} />;
  } else if (icon.kind === 'custom' && icon.value.startsWith('data:image/')) {
    content = (
      <image
        href={icon.value}
        x={-size / 2}
        y={-size}
        width={size}
        height={size}
        preserveAspectRatio="xMidYMax meet"
        className="iso-icon iso-icon-image"
        aria-hidden="true"
      />
    );
  } else {
    content = <GameIcon name={fallback} size={size} tone={tone} />;
  }

  // Свечение — отдельный слой-копия под значком. Пульсирует только его
  // прозрачность, поэтому drop-shadow не пересчитывается каждый кадр и
  // свечение не пропадает при панорамировании. Слой лежит вне вложенного
  // SVG значка — фильтры на прямых потомках сцены надёжнее.
  const ember = (
    <>
      <g className="iso-ember-glow" style={emberStyle} aria-hidden="true">
        {content}
      </g>
      <g className="iso-ember-core">{content}</g>
    </>
  );

  if (!rotation) return <>{ember}</>;

  return (
    <g className="iso-icon-rotation" transform={`rotate(${rotation})`}>
      {ember}
    </g>
  );
}
