import { GAME_ICONS, type GameIconName } from './icon-data';

export type { GameIconName };

interface GameIconProps {
  name: GameIconName;
  size?: number;
  tone?: 'amber' | 'teal';
  className?: string;
}

/**
 * Иконка постройки. Рисуется как вложенный SVG: низ иконки приходится
 * на точку якоря, поэтому значок стоит на террасе, а не висит в воздухе.
 */
export function GameIcon({ name, size = 150, tone = 'amber', className }: GameIconProps) {
  const icon = GAME_ICONS[name];
  return (
    <svg
      x={-size / 2}
      y={-size}
      width={size}
      height={size}
      viewBox={icon.viewBox}
      overflow="visible"
      className={`iso-icon iso-icon-${tone}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      {icon.paths.map((d, index) => (
        <path key={index} d={d} />
      ))}
    </svg>
  );
}
