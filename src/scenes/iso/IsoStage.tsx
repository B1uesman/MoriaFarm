import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { TILE_H, TILE_W } from './iso';

const MIN_SCALE = 0.6;
const MAX_SCALE = 2.6;
/**
 * Запас панорамирования за краем картины в мировых единицах: у границ сцены
 * остаётся немного места, чтобы удобно ставить и перетаскивать крайние значки.
 * За картиной видна тёмная подложка, поэтому пустота не открывается.
 */
const PAN_MARGIN = 180;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export interface StageBackdrop {
  src: string;
  /** Мировой прямоугольник картины: фон двигается и масштабируется вместе со сценой. */
  rect: { x: number; y: number; width: number; height: number };
  /** Затемнение поверх картины, 0..1. */
  tint?: number;
}

interface IsoStageProps {
  gridW: number;
  gridH: number;
  children: ReactNode;
  backdrop?: ReactNode;
  /** Живописный фон. Живёт в SVG и не даёт открыть пустоту за своими краями. */
  backdropImage?: StageBackdrop;
  overlay?: ReactNode;
  className?: string;
  initialScale?: number;
  hint?: ReactNode;
}

interface StageView {
  scale: number;
  x: number;
  y: number;
}

export function IsoStage({
  gridW,
  gridH,
  children,
  backdrop,
  backdropImage,
  overlay,
  className,
  initialScale = 1,
  hint,
}: IsoStageProps) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const pinchRef = useRef<{ dist: number; scale: number } | null>(null);
  const interactionTimer = useRef<number | null>(null);

  const worldW = (gridW + gridH) * (TILE_W / 2);
  const worldH = (gridW + gridH) * (TILE_H / 2);
  const viewX = -(gridH * TILE_W) / 2 - 120;
  const viewY = -240;
  const viewW = worldW + 240;
  const viewH = worldH + 420;

  const rect = backdropImage?.rect;

  /**
   * Минимальный масштаб: видимая область viewBox не должна быть больше картины,
   * иначе по краям открывается пустота.
   */
  const minScale = rect
    ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, viewW / rect.width, viewH / rect.height))
    : MIN_SCALE;

  const [size, setSize] = useState({ w: 0, h: 0 });

  // Сколько экранных пикселей приходится на мировую единицу при масштабе 1.
  const pxPerWorldBase =
    size.w > 0 && size.h > 0 ? Math.min(size.w / viewW, size.h / viewH) : 0;

  /**
   * Камера живёт в ref, а viewBox обновляется напрямую у SVG-элемента.
   * Раньше каждый pointermove вызывал setState и React заново сверял всё
   * дерево сцены (сотни узлов с фильтрами) — на ферме это подвешивало
   * вкладку и приводило к чёрному экрану. Теперь React не участвует
   * в панорамировании и масштабировании вовсе.
   */
  const viewRef = useRef<StageView>({ scale: Math.max(initialScale, minScale), x: 0, y: 0 });

  const rectRef = useRef(rect);
  rectRef.current = rect;
  const minScaleRef = useRef(minScale);
  minScaleRef.current = minScale;
  const pxBaseRef = useRef(pxPerWorldBase);
  pxBaseRef.current = pxPerWorldBase;

  // Ширина мягкой кромки фона: картина растворяется в тёмной подложке,
  // а не обрывается резкой границей по краю области панорамирования.
  const feather = rect ? Math.min(320, Math.min(rect.width, rect.height) * 0.14) : 0;

  const featherXMask = rect ? (
    <mask
      id="isoFeatherX"
      x={rect.x - 600}
      y={rect.y - 600}
      width={rect.width + 1200}
      height={rect.height + 1200}
      maskUnits="userSpaceOnUse"
    >
      <rect x={rect.x} y={rect.y} width={rect.width} height={rect.height} fill="#ffffff" />
      <rect x={rect.x} y={rect.y} width={feather} height={rect.height} fill="url(#isoFeatherLeft)" />
      <rect
        x={rect.x + rect.width - feather}
        y={rect.y}
        width={feather}
        height={rect.height}
        fill="url(#isoFeatherRight)"
      />
    </mask>
  ) : null;

  const featherYMask = rect ? (
    <mask
      id="isoFeatherY"
      x={rect.x - 600}
      y={rect.y - 600}
      width={rect.width + 1200}
      height={rect.height + 1200}
      maskUnits="userSpaceOnUse"
    >
      <rect x={rect.x} y={rect.y} width={rect.width} height={rect.height} fill="#ffffff" />
      <rect x={rect.x} y={rect.y} width={rect.width} height={feather} fill="url(#isoFeatherTop)" />
      <rect
        x={rect.x}
        y={rect.y + rect.height - feather}
        width={rect.width}
        height={feather}
        fill="url(#isoFeatherBottom)"
      />
    </mask>
  ) : null;

  /** Допустимый сдвиг камеры в экранных пикселях: видимая область остаётся внутри картины. */
  const limitsFor = useCallback(
    (scale: number): { x: number; y: number } => {
      const image = rectRef.current;
      const pxBase = pxBaseRef.current;
      if (!image || pxBase <= 0) return { x: 0, y: 0 };
      const visibleW = viewW / scale;
      const visibleH = viewH / scale;
      const centerOffsetX = image.x + image.width / 2 - (viewX + viewW / 2);
      const centerOffsetY = image.y + image.height / 2 - (viewY + viewH / 2);
      const marginX = Math.max(0, (image.width - visibleW) / 2 - Math.abs(centerOffsetX)) + PAN_MARGIN;
      const marginY = Math.max(0, (image.height - visibleH) / 2 - Math.abs(centerOffsetY)) + PAN_MARGIN;
      const px = pxBase * scale;
      return { x: marginX * px, y: marginY * px };
    },
    [viewX, viewY, viewW, viewH],
  );

  const boxFor = useCallback(
    (view: StageView) => {
      const scale = Math.max(0.0001, view.scale);
      const px = Math.max(0.0001, pxBaseRef.current * view.scale);
      const w = viewW / scale;
      const h = viewH / scale;
      return {
        x: viewX + (viewW - w) / 2 - view.x / px,
        y: viewY + (viewH - h) / 2 - view.y / px,
        w,
        h,
      };
    },
    [viewX, viewY, viewW, viewH],
  );

  /** Применяет камеру: защита от NaN, ограничение границ, запись viewBox в SVG. */
  const applyView = useCallback(
    (next: StageView) => {
      const scale = clamp(
        Number.isFinite(next.scale) ? next.scale : minScaleRef.current,
        minScaleRef.current,
        MAX_SCALE,
      );
      const limits = limitsFor(scale);
      const x = Number.isFinite(next.x) ? clamp(next.x, -limits.x, limits.x) : 0;
      const y = Number.isFinite(next.y) ? clamp(next.y, -limits.y, limits.y) : 0;
      const view = { scale, x, y };
      viewRef.current = view;
      const box = boxFor(view);
      const svg = svgRef.current;
      if (svg) {
        svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
      }
    },
    [boxFor, limitsFor],
  );

  useEffect(() => {
    const element = sceneRef.current;
    if (!element) return;
    const update = () => setSize({ w: element.clientWidth, h: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  // Размер сцены или минимальный масштаб изменились — пересчитываем viewBox.
  useLayoutEffect(() => {
    applyView(viewRef.current);
  }, [applyView, size.w, size.h, minScale]);

  useEffect(
    () => () => {
      if (interactionTimer.current) window.clearTimeout(interactionTimer.current);
    },
    [],
  );

  const beginInteraction = () => {
    sceneRef.current?.classList.add('is-interacting');
    if (interactionTimer.current) {
      window.clearTimeout(interactionTimer.current);
      interactionTimer.current = null;
    }
  };

  const endInteraction = () => {
    if (interactionTimer.current) window.clearTimeout(interactionTimer.current);
    interactionTimer.current = window.setTimeout(() => {
      sceneRef.current?.classList.remove('is-interacting');
      interactionTimer.current = null;
    }, 160);
  };

  // Нативный wheel-обработчик: React навешивает wheel пассивно, из-за чего
  // нельзя отменить прокрутку страницы и зум срабатывает «рывками».
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      beginInteraction();
      const step = event.deltaY > 0 ? -0.12 : 0.12;
      applyView({
        scale: viewRef.current.scale + step,
        x: viewRef.current.x,
        y: viewRef.current.y,
      });
      endInteraction();
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyView]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest('.iso-obj')) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Не все браузеры разрешают захват — панорамирование работает и без него.
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) {
      dragRef.current = {
        x: event.clientX,
        y: event.clientY,
        tx: viewRef.current.x,
        ty: viewRef.current.y,
      };
      beginInteraction();
    } else if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      pinchRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        scale: viewRef.current.scale,
      };
      dragRef.current = null;
      beginInteraction();
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size >= 2 && pinchRef.current) {
      const [a, b] = Array.from(pointers.current.values());
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const ratio = distance / Math.max(1, pinchRef.current.dist);
      applyView({
        scale: pinchRef.current.scale * ratio,
        x: viewRef.current.x,
        y: viewRef.current.y,
      });
      return;
    }

    const drag = dragRef.current;
    if (drag) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      applyView({
        scale: viewRef.current.scale,
        x: drag.tx + dx,
        y: drag.ty + dy,
      });
    }
  };

  const endPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinchRef.current = null;
    if (pointers.current.size === 0) {
      dragRef.current = null;
      endInteraction();
    }
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Захват мог быть потерян браузером — это не повод падать.
    }
  };

  const zoomBy = (delta: number) => {
    applyView({
      scale: viewRef.current.scale + delta,
      x: viewRef.current.x,
      y: viewRef.current.y,
    });
  };

  const resetView = () =>
    applyView({ scale: Math.max(initialScale, minScaleRef.current), x: 0, y: 0 });

  // Начальный viewBox считается из ref-камеры: до первого ResizeObserver
  // сдвиг равен нулю, поэтому позиционирование остаётся корректным.
  const initialBox = boxFor(viewRef.current);

  return (
    <div className={`iso-scene ${className ?? ''}`} ref={sceneRef}>
      <div
        className="iso-viewport"
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="iso-layer">
          <svg
            ref={svgRef}
            className="iso-svg"
            viewBox={`${initialBox.x} ${initialBox.y} ${initialBox.w} ${initialBox.h}`}
            preserveAspectRatio="xMidYMid meet"
            role="group"
          >
            {backdrop}
            {backdropImage ? (
              <g className="iso-painted" aria-hidden="true">
                {(() => {
                  const r = backdropImage.rect;
                  const fw = r ? Math.min(320, Math.min(r.width, r.height) * 0.14) : 0;
                  return (
                    <defs>
                      {featherXMask}
                      {featherYMask}
                      <linearGradient
                        id="isoFeatherLeft"
                        x1={r.x}
                        y1="0"
                        x2={r.x + fw}
                        y2="0"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#000000" />
                        <stop offset="100%" stopColor="#ffffff" />
                      </linearGradient>
                      <linearGradient
                        id="isoFeatherRight"
                        x1={r.x + r.width}
                        y1="0"
                        x2={r.x + r.width - fw}
                        y2="0"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#000000" />
                        <stop offset="100%" stopColor="#ffffff" />
                      </linearGradient>
                      <linearGradient
                        id="isoFeatherTop"
                        x1="0"
                        y1={r.y}
                        x2="0"
                        y2={r.y + fw}
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#000000" />
                        <stop offset="100%" stopColor="#ffffff" />
                      </linearGradient>
                      <linearGradient
                        id="isoFeatherBottom"
                        x1="0"
                        y1={r.y + r.height}
                        x2="0"
                        y2={r.y + r.height - fw}
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#000000" />
                        <stop offset="100%" stopColor="#ffffff" />
                      </linearGradient>
                    </defs>
                  );
                })()}
                <rect
                  x={backdropImage.rect.x - 600}
                  y={backdropImage.rect.y - 600}
                  width={backdropImage.rect.width + 1200}
                  height={backdropImage.rect.height + 1200}
                  fill="#06110f"
                />
                <g mask={backdropImage.rect ? 'url(#isoFeatherY)' : undefined}>
                  <g mask={backdropImage.rect ? 'url(#isoFeatherX)' : undefined}>
                    <image
                      href={backdropImage.src}
                      x={backdropImage.rect.x}
                      y={backdropImage.rect.y}
                      width={backdropImage.rect.width}
                      height={backdropImage.rect.height}
                      preserveAspectRatio="xMidYMid slice"
                    />
                    <rect
                      x={backdropImage.rect.x}
                      y={backdropImage.rect.y}
                      width={backdropImage.rect.width}
                      height={backdropImage.rect.height}
                      fill="#05100f"
                      opacity={backdropImage.tint ?? 0.08}
                    />
                  </g>
                </g>
              </g>
            ) : null}
            {children}
            {overlay}
          </svg>
        </div>
      </div>

      <div className="iso-vignette" aria-hidden="true" />
      <div className="iso-frame-shade" aria-hidden="true" />

      {hint ? <div className="scene-hint">{hint}</div> : null}

      <div className="scene-controls">
        <button type="button" className="icon-btn" onClick={() => zoomBy(0.2)} aria-label="Приблизить">
          +
        </button>
        <button type="button" className="icon-btn" onClick={() => zoomBy(-0.2)} aria-label="Отдалить">
          −
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-small"
          onClick={resetView}
          aria-label="Сбросить вид"
          title="Сбросить вид"
        >
          ⌂
        </button>
      </div>
    </div>
  );
}
