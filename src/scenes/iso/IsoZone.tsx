import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

/** Порог в экранных пикселях: до него жест считается кликом, после — перетаскиванием. */
const DRAG_THRESHOLD_PX = 6;
/** Невидимый запас хитбокса со всех сторон, чтобы значок было проще схватить. */
const HIT_PADDING = 10;

interface IsoZoneProps {
  id: string;
  /** Мировые координаты якоря объекта. */
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  selected: boolean;
  pinned?: boolean;
  draggable?: boolean;
  onSelect: (id: string) => void;
  onHover?: (id: string | null) => void;
  onMove?: (id: string, x: number, y: number) => void;
  children: ReactNode;
  /** Смещение подписи относительно верха зоны. */
  labelDy?: number;
  auraWidth?: number;
}

interface Gesture {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  offsetX: number;
  offsetY: number;
  canDrag: boolean;
  moved: boolean;
}

function toWorld(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } {
  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  const matrix = svg.getScreenCTM();
  if (!matrix) return { x: 0, y: 0 };
  const local = point.matrixTransform(matrix.inverse());
  return { x: local.x, y: local.y };
}

/**
 * Интерактивная зона. Наведение и выбор показываются свечением по контуру,
 * подпись плавает над объектом. Объект можно перетаскивать, если он не закреплён.
 *
 * Клик и перетаскивание разведены жёстко: выбор срабатывает только на
 * pointerup без сдвига, поэтому после перетаскивания панель не открывается.
 * Слежение за указателем идёт через window — жест не срывается, когда курсор
 * уходит с элемента или браузер не даёт pointer capture.
 */
export function IsoZone({
  id,
  x,
  y,
  width,
  height,
  title,
  subtitle,
  selected,
  pinned = false,
  draggable = false,
  onSelect,
  onHover,
  onMove,
  children,
  labelDy = 0,
  auraWidth,
}: IsoZoneProps) {
  const [preview, setPreview] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const gestureRef = useRef<Gesture | null>(null);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const pos = preview ?? { x, y };
  const aura = auraWidth ?? 180;

  // Жест мог прерваться размонтированием — снимаем слушатели window.
  useEffect(
    () => () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    },
    [],
  );

  const beginGesture = (event: ReactPointerEvent<SVGGElement>) => {
    if (event.button !== 0) return;
    // Клик по объекту не должен превращаться в панорамирование сцены,
    // даже если объект закреплён и не перетаскивается.
    event.stopPropagation();
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;

    const canDrag = draggable && !pinned;
    const point = canDrag ? toWorld(svg, event.clientX, event.clientY) : null;
    const gesture: Gesture & { svg: SVGSVGElement; scene: Element | null } = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      offsetX: point ? x - point.x : 0,
      offsetY: point ? y - point.y : 0,
      canDrag,
      moved: false,
      svg,
      scene: svg.closest('.iso-scene'),
    };
    gestureRef.current = gesture;
    lastRef.current = { x, y };

    const finish = (cancelled: boolean) => {
      cleanup();
      const moved = gesture.moved;
      const last = lastRef.current;
      gestureRef.current = null;
      lastRef.current = null;
      setDragging(false);
      setPreview(null);
      if (cancelled) return;
      if (moved) {
        if (last) onMove?.(id, last.x, last.y);
        return;
      }
      onSelect(id);
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== gesture.pointerId) return;
      if (!gesture.canDrag) return;
      if (!gesture.moved) {
        const dx = moveEvent.clientX - gesture.startClientX;
        const dy = moveEvent.clientY - gesture.startClientY;
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        gesture.moved = true;
        setDragging(true);
        gesture.scene?.classList.add('is-object-dragging');
      }
      const world = toWorld(gesture.svg, moveEvent.clientX, moveEvent.clientY);
      const next = { x: world.x + gesture.offsetX, y: world.y + gesture.offsetY };
      lastRef.current = next;
      setPreview(next);
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== gesture.pointerId) return;
      finish(false);
    };

    const onPointerCancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== gesture.pointerId) return;
      finish(true);
    };

    const onKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') finish(true);
    };

    function cleanup() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
      gesture.scene?.classList.remove('is-object-dragging');
      if (cleanupRef.current === cleanup) cleanupRef.current = null;
    }

    cleanupRef.current?.();
    cleanupRef.current = cleanup;

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('keydown', onKeyDown);
  };

  return (
    <g
      className={`iso-obj${selected ? ' is-selected' : ''}${pinned ? ' is-pinned' : ''}${dragging ? ' is-dragging' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(id);
        }
      }}
      onPointerDown={beginGesture}
      onPointerEnter={() => onHover?.(id)}
      onPointerLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(id)}
      onBlur={() => onHover?.(null)}
    >
      <ellipse className="iso-aura" cx={pos.x} cy={pos.y + 8} rx={aura / 2} ry={aura / 5} fill="url(#isoAura)" />
      <g className="iso-art" transform={`translate(${pos.x},${pos.y})`}>
        {children}
      </g>
      <rect
        className="iso-hit"
        x={pos.x - width / 2 - HIT_PADDING}
        y={pos.y - height - HIT_PADDING}
        width={width + HIT_PADDING * 2}
        height={height + HIT_PADDING * 2}
        rx={24}
      />
      <g className="iso-caption" transform={`translate(${pos.x}, ${pos.y - height + labelDy})`}>
        <text className="iso-caption-title" textAnchor="middle">
          {title}
        </text>
        {subtitle ? (
          <text className="iso-caption-sub" textAnchor="middle" y={26}>
            {subtitle}
          </text>
        ) : null}
        {pinned ? (
          <text className="iso-caption-pin" textAnchor="middle" y={subtitle ? 50 : 26}>
            закреплено
          </text>
        ) : null}
      </g>
    </g>
  );
}
