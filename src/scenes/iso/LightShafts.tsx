import type { BackdropRect } from './backdrop';

interface LightShaftsProps {
  /** Мировой прямоугольник картины: от него считаются позиции и размеры лучей. */
  rect: BackdropRect;
}

interface Shaft {
  /** Центр луча по X в долях ширины картины. */
  fx: number;
  /** Ширина луча в долях ширины картины. */
  width: number;
  /** Наклон в градусах: все лучи идут из расщелины примерно в одну сторону. */
  tilt: number;
  /** Базовая прозрачность группы. */
  opacity: number;
  /** Сдвиг анимации «дыхания», чтобы лучи не мигали синхронно. */
  delay: number;
}

/**
 * Лучи специально выходят далеко за края картины: верх и низ не попадают
 * в зону, до которой можно доехать камерой (там запас панорамирования
 * ограничен), а бока растворены маской. Поэтому у колонн нет видимых торцов.
 */
const SHAFTS: Shaft[] = [
  { fx: 0.02, width: 0.2, tilt: -13, opacity: 0.2, delay: 0 },
  { fx: 0.28, width: 0.16, tilt: -9, opacity: 0.16, delay: -3.5 },
  { fx: 0.52, width: 0.22, tilt: -15, opacity: 0.22, delay: -6 },
  { fx: 0.78, width: 0.17, tilt: -10, opacity: 0.17, delay: -2 },
  { fx: 1.0, width: 0.2, tilt: -12, opacity: 0.2, delay: -5 },
];

export function LightShafts({ rect }: LightShaftsProps) {
  // Запас сверху и снизу заметно больше, чем PAN_MARGIN в IsoStage,
  // поэтому торцы лучей никогда не попадают в кадр.
  const top = rect.y - 1500;
  const bottom = rect.y + rect.height + 700;
  const height = bottom - top;

  return (
    <g className="iso-shafts" pointerEvents="none" aria-hidden="true">
      {SHAFTS.map((shaft, index) => {
        const width = rect.width * shaft.width;
        const x = rect.x + rect.width * shaft.fx - width / 2;
        // Луч слегка расходится книзу, как столб света из расщелины в своде.
        const spread = width * 0.35;
        const points = [
          `${width * 0.16},0`,
          `${width * 0.84},0`,
          `${width + spread},${height}`,
          `${-spread},${height}`,
        ].join(' ');
        return (
          <g
            key={index}
            transform={`translate(${x}, ${top}) rotate(${shaft.tilt} ${width / 2} 0)`}
            opacity={shaft.opacity}
          >
            <g className="iso-shaft" style={{ animationDelay: `${shaft.delay}s` }}>
              <polygon points={points} fill="url(#isoShaftFall)" mask="url(#isoShaftMask)" />
            </g>
          </g>
        );
      })}
    </g>
  );
}
