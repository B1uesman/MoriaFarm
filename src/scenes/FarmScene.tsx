import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useGameStore } from '../store';
import { planById, planPercent } from '../data';
import type { FarmElement, FarmKind } from '../types';
import {
  FARM_GRID_H,
  FARM_GRID_W,
  FARM_KIND_LABEL,
  FARM_PEN_PADDING,
  clampFarmArea,
  isAnimalKind,
  type FarmArea,
} from '../farmLayout';
import { IsoStage } from './iso/IsoStage';
import { IsoDefs } from './iso/IsoDefs';
import { LightShafts } from './iso/LightShafts';
import { CAVE_IMAGE, FARM_BACKDROP } from './iso/backdrop';
import { fromIso, iso, isoDepth, isoHash, type Point } from './iso/iso';
import {
  Brazier,
  CaveRock,
  CaveRockWall,
  Chicken,
  Crop,
  Crystal,
  Goat,
  HayBale,
  MushroomCluster,
  Pig,
  Rabbit,
  Stalactite,
  WaterPond,
} from './iso/FarmArt';

const GRID_W = FARM_GRID_W;
const GRID_H = FARM_GRID_H;
const DRAG_THRESHOLD_PX = 6;
const HANDLE_R = 13;

type Rect = FarmArea;

function inside(rect: Rect, gx: number, gy: number): boolean {
  return gx >= rect.x && gx < rect.x + rect.w && gy >= rect.y && gy < rect.y + rect.h;
}

function insideAny(rects: Rect[], gx: number, gy: number): boolean {
  return rects.some((rect) => inside(rect, gx, gy));
}

/** Мировые точки четырёх углов зоны (чуть внутрь, как у изгороди). */
function areaCorners(area: Rect): Point[] {
  return [
    iso(area.x - 0.4, area.y - 0.4),
    iso(area.x + area.w - 0.6, area.y - 0.4),
    iso(area.x + area.w - 0.6, area.y + area.h - 0.6),
    iso(area.x - 0.4, area.y + area.h - 0.6),
  ];
}

/** Углы корки земли в координатах сетки. */
const CRUST = { x0: -1.6, y0: -1.6, x1: GRID_W + 0.6, y1: GRID_H + 0.6 };
/** Насколько приподнята терраса: высота видимых боковых граней, px. */
const TERRACE_DROP = 52;

/** Точки одной стороны корки с hash-джиттером (концы сторон не двигаются). */
function tornEdge(ax: number, ay: number, bx: number, by: number, seed: number): Array<[number, number]> {
  const len = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(4, Math.round(len / 1.5));
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const inner = i > 0 && i < steps;
    const j = inner ? (isoHash(seed, i, 7) - 0.5) * 1.6 : 0;
    return [ax + (bx - ax) * t + nx * j, ay + (by - ay) * t + ny * j] as [number, number];
  });
}

/** Неревный контур корки: 4 стороны с джиттером вершин, общий для всех слоёв. */
function crustContour(): Array<[number, number]> {
  const { x0, y0, x1, y1 } = CRUST;
  const base: Array<[number, number]> = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  const corners = base.map(([cx, cy], k) => [
    cx + (isoHash(k, 71, 13) - 0.5) * 1.4,
    cy + (isoHash(k, 73, 17) - 0.5) * 1.4,
  ] as [number, number]);
  const pts: Array<[number, number]> = [];
  for (let k = 0; k < 4; k += 1) {
    const a = corners[k];
    const b = corners[(k + 1) % 4];
    pts.push(...tornEdge(a[0], a[1], b[0], b[1], 100 + k).slice(0, -1));
  }
  return pts;
}

function toPoints(pts: Array<[number, number]>, dy = 0): string {
  return pts.map(([gx, gy]) => {
    const p = iso(gx, gy);
    return `${p.x},${p.y + dy}`;
  }).join(' ');
}

/** Пересечение двух зон в координатах сетки. */
function areasOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Кандидаты под пруд у края поля: первый без пересечений с постройками. */
const POND_SPOTS: Array<Rect & { gx: number; gy: number }> = [
  { x: -0.6, y: 12.4, w: 6.6, h: 6.0, gx: 2.6, gy: 15.2 },
  { x: 18.4, y: 12.8, w: 6.4, h: 5.6, gx: 21.4, gy: 15.4 },
  { x: 18.0, y: -0.8, w: 6.6, h: 5.4, gx: 21.2, gy: 1.8 },
];

function findPondSpot(areas: Rect[]): (Rect & { gx: number; gy: number }) | null {
  return POND_SPOTS.find((spot) => !areas.some((area) => areasOverlap(area, spot))) ?? null;
}

/** Земляная терраса фермы: объёмное плато с рваной каймой, тропы и декор. */
function FarmGround({ areas }: { areas: Rect[] }) {
  const contour = crustContour();
  const contourStr = toPoints(contour);
  const center = iso((GRID_W - 1) / 2, (GRID_H - 1) / 2);
  const { x0, y0, x1, y1 } = CRUST;

  // Стороны корки: 1 — передняя правая, 2 — передняя левая (видимые грани).
  const sideRight = tornEdge(CRUST.x1 + (isoHash(1, 71, 13) - 0.5) * 1.4, y0 + (isoHash(1, 73, 17) - 0.5) * 1.4, CRUST.x1 + (isoHash(2, 71, 13) - 0.5) * 1.4, CRUST.y1 + (isoHash(2, 73, 17) - 0.5) * 1.4, 101);
  const sideLeft = tornEdge(CRUST.x1 + (isoHash(2, 71, 13) - 0.5) * 1.4, CRUST.y1 + (isoHash(2, 73, 17) - 0.5) * 1.4, CRUST.x0 + (isoHash(3, 71, 13) - 0.5) * 1.4, CRUST.y1 + (isoHash(3, 73, 17) - 0.5) * 1.4, 102);

  const pond = findPondSpot(areas);

  const paths: Array<[number, number, number, number]> = [
    [11, 17, 11, 12],
    [11, 12, 16, 9],
    [16, 9, 19, 5],
    [11, 12, 8, 10],
    [8, 10, 6, 6],
    [16, 9, 13, 6],
    [13, 6, 12, 4],
    [8, 10, 4, 9],
    [6, 6, 10, 4],
    [11, 12, 12, 14],
    [11, 12, 14, 12],
  ];

  return (
    <g pointerEvents="none">
      <clipPath id="farm-top-clip">
        <polygon points={contourStr} />
      </clipPath>

      <ellipse cx={center.x} cy={center.y + 170} rx={1760} ry={540} fill="url(#isoContact)" opacity="0.85" />

      {/* Боковые грани террасы: слева темнее-светлее, справа глубже. */}
      <polygon points={toPoints(sideRight) + ` ${[...sideRight].reverse().map(([gx, gy]) => { const p = iso(gx, gy); return `${p.x},${p.y + TERRACE_DROP}`; }).join(' ')}`} fill="url(#farmCliffRight)" stroke="#141810" strokeWidth="2" strokeLinejoin="round" />
      <polygon points={toPoints(sideLeft) + ` ${[...sideLeft].reverse().map(([gx, gy]) => { const p = iso(gx, gy); return `${p.x},${p.y + TERRACE_DROP}`; }).join(' ')}`} fill="url(#farmCliffLeft)" stroke="#141810" strokeWidth="2" strokeLinejoin="round" />
      {/* Слоистость породы на гранях. */}
      {[18, 34].map((dy) => (
        <g key={`strata-${dy}`} opacity="0.45">
          <polyline points={toPoints(sideRight, dy)} fill="none" stroke="#0c0f07" strokeWidth="3" />
          <polyline points={toPoints(sideLeft, dy)} fill="none" stroke="#0c0f07" strokeWidth="3" />
        </g>
      ))}

      {/* Верхняя поверхность плато: база + мягкие пятна влажности/перегноя. */}
      <polygon points={contourStr} fill="url(#farmPlateTop)" stroke="#2b2c1e" strokeWidth="7" strokeLinejoin="round" />
      <g clipPath="url(#farm-top-clip)">
        <ellipse cx={iso(7, 6).x} cy={iso(7, 6).y} rx={620} ry={300} fill="url(#farmMoisture)" opacity="0.6" />
        <ellipse cx={iso(16.5, 11).x} cy={iso(16.5, 11).y} rx={520} ry={250} fill="url(#farmCompost)" opacity="0.55" />
        <ellipse cx={iso(6, 13.5).x} cy={iso(6, 13.5).y} rx={460} ry={220} fill="url(#farmMoisture)" opacity="0.5" />
        <ellipse cx={iso(19, 4).x} cy={iso(19, 4).y} rx={380} ry={180} fill="url(#farmCompost)" opacity="0.4" />

        {/* Лёгкая сетка клеток: два оттенка по isoHash, читается «поле». */}
        {Array.from({ length: GRID_H }, (_, gy) =>
          Array.from({ length: GRID_W }, (_, gx) => {
            const light = isoHash(gx, gy, 3) > 0.5;
            const a = iso(gx, gy);
            const b = iso(gx + 1, gy);
            const c = iso(gx + 1, gy + 1);
            const d = iso(gx, gy + 1);
            return (
              <polygon
                key={`cell-${gx}-${gy}`}
                points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`}
                fill={light ? '#e8f0d0' : '#000000'}
                opacity={light ? 0.04 : 0.06}
              />
            );
          }),
        )}
      </g>

      {/* Обломки камней вдоль рваной каймы: переход земля -> порода. */}
      {contour.filter((_, i) => i % 3 === 0).map(([gx, gy], i) => {
        const p = iso(gx, gy);
        const size = 9 + isoHash(i, 41, 53) * 14;
        const ox = (isoHash(i, 43, 59) - 0.5) * 22;
        const oy = (isoHash(i, 47, 61) - 0.5) * 10;
        return (
          <g key={`rim-${i}`} transform={`translate(${p.x + ox},${p.y + oy})`}>
            <ellipse cx="0" cy="0" rx={size} ry={size * 0.55} fill="#20241a" stroke="#2b2c1e" strokeWidth="2" />
            <ellipse cx={-size * 0.2} cy={-size * 0.22} rx={size * 0.5} ry={size * 0.26} fill="#343a28" opacity="0.7" />
          </g>
        );
      })}

      {/* Тропы: квадратичные кривые с переменной шириной, 3 слоя + камни. */}
      {paths.map((segment, index) => {
        const from = iso(segment[0], segment[1]);
        const to = iso(segment[2], segment[3]);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.hypot(dx, dy) || 1;
        const bend = (isoHash(index, 3, 17) - 0.5) * 110;
        const cxp = (from.x + to.x) / 2 - (dy / len) * bend;
        const cyp = (from.y + to.y) / 2 + (dx / len) * bend;
        const d = `M${from.x} ${from.y} Q${cxp} ${cyp} ${to.x} ${to.y}`;
        const w = 30 + isoHash(index, 5, 19) * 18;
        const stones = [0.3, 0.72].map((t, s) => {
          const it = 1 - t;
          const px = it * it * from.x + 2 * it * t * cxp + t * t * to.x;
          const py = it * it * from.y + 2 * it * t * cyp + t * t * to.y;
          const side = isoHash(index, 7 + s, 23) > 0.5 ? 1 : -1;
          const off = w / 2 + 8 + isoHash(index, 9 + s, 29) * 8;
          return (
            <ellipse
              key={s}
              cx={px - (dy / len) * off * side}
              cy={py + (dx / len) * off * side}
              rx={6 + isoHash(index, 11 + s, 31) * 6}
              ry={4 + isoHash(index, 13 + s, 37) * 3}
              fill="#2a2a1e"
              opacity="0.55"
            />
          );
        });
        return (
          <g key={index}>
            <path d={d} fill="none" stroke="#3a2f1e" strokeWidth={w + 14} strokeLinecap="round" opacity="0.5" />
            <path d={d} fill="none" stroke="url(#farmPath)" strokeWidth={w} strokeLinecap="round" opacity="0.62" />
            <path d={d} fill="none" stroke="#b09a6a" strokeWidth="7" strokeLinecap="round" opacity="0.14" />
            {stones}
          </g>
        );
      })}

      {Array.from({ length: 54 }, (_, index) => {
        const gx = -0.4 + isoHash(index, 3, 41) * (GRID_W + 0.2);
        const gy = -0.4 + isoHash(index, 9, 43) * (GRID_H + 0.2);
        if (insideAny(areas, gx, gy)) return null;
        const point = iso(gx, gy);
        const size = 16 + isoHash(index, 5, 47) * 26;
        return (
          <g key={`moss-${index}`} transform={`translate(${point.x},${point.y})`}>
            <ellipse cx="0" cy="0" rx={size} ry={size * 0.42} fill="#3d4a2c" opacity="0.35" />
            <ellipse cx={size * 0.3} cy={-size * 0.16} rx={size * 0.5} ry={size * 0.22} fill="#556b39" opacity="0.22" />
          </g>
        );
      })}

      {Array.from({ length: 34 }, (_, index) => {
        const gx = -0.2 + isoHash(index, 21, 83) * (GRID_W + 0.4);
        const gy = -0.2 + isoHash(index, 23, 89) * (GRID_H + 0.4);
        const point = iso(gx, gy);
        const size = 10 + isoHash(index, 27, 97) * 16;
        return (
          <g key={`stone-${index}`} transform={`translate(${point.x},${point.y})`} opacity="0.5">
            <ellipse cx="0" cy="0" rx={size} ry={size * 0.5} fill="#2a2a1e" />
            <ellipse cx={-size * 0.2} cy={-size * 0.18} rx={size * 0.5} ry={size * 0.24} fill="#464632" opacity="0.7" />
          </g>
        );
      })}

      {Array.from({ length: 30 }, (_, index) => {
        const gx = isoHash(index, 11, 61) * GRID_W;
        const gy = isoHash(index, 13, 67) * GRID_H;
        const point = iso(gx, gy);
        const h = 12 + isoHash(index, 17, 71) * 12;
        return (
          <g key={`grass-${index}`} transform={`translate(${point.x},${point.y})`} opacity="0.5">
            <path d={`M0 0 q-3 -${h * 0.6} -7 -${h}`} stroke="#6a7d45" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d={`M0 0 q1 -${h * 0.7} 2 -${h * 1.1}`} stroke="#7d8f50" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d={`M0 0 q4 -${h * 0.5} 8 -${h * 0.9}`} stroke="#5d7040" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        );
      })}

      {/* Пояс скальных уступов по периметру: глыбы и стены с вариациями. */}
      {Array.from({ length: 16 }, (_, i) => {
        const side = i % 4;
        const t = 0.08 + isoHash(i, 29, 41) * 0.84;
        const out = 0.9 + isoHash(i, 31, 43) * 1.3;
        let gx = 0;
        let gy = 0;
        if (side === 0) { gx = x0 + (x1 - x0) * t; gy = y0 - out; }
        else if (side === 1) { gx = x1 + out; gy = y0 + (y1 - y0) * t; }
        else if (side === 2) { gx = x1 - (x1 - x0) * t; gy = y1 + out; }
        else { gx = x0 - out; gy = y1 - (y1 - y0) * t; }
        const point = iso(gx, gy);
        const scale = 0.7 + isoHash(i, 37, 47) * 0.9;
        const flip = isoHash(i, 41, 51) > 0.5;
        return i % 3 === 0
          ? <CaveRockWall key={`wall-${i}`} x={point.x} y={point.y} scale={scale} flip={flip} />
          : <CaveRock key={`rock-${i}`} x={point.x} y={point.y} scale={scale} flip={flip} />;
      })}

      {/* Пруд у края поля — если место свободно от построек. */}
      {pond ? <WaterPond x={iso(pond.gx, pond.gy).x} y={iso(pond.gx, pond.gy).y} scale={0.92} /> : null}
    </g>
  );
}

function FenceEdge({ a, b }: { a: Point; b: Point }) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(2, Math.round(length / 56));
  const posts = Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
  return (
    <g>
      <path d={`M${a.x} ${a.y - 28} L${b.x} ${b.y - 28}`} stroke="#6b4a2c" strokeWidth="5" strokeLinecap="round" opacity="0.92" />
      <path d={`M${a.x} ${a.y - 14} L${b.x} ${b.y - 14}`} stroke="#54381f" strokeWidth="4" strokeLinecap="round" opacity="0.92" />
      {posts.map((post, index) => (
        <g key={index}>
          <path d={`M${post.x - 4} ${post.y + 2} L${post.x - 4} ${post.y - 34} L${post.x} ${post.y - 38} L${post.x} ${post.y - 2} Z`} fill="#4a3421" stroke="#2f2317" strokeWidth="1.4" />
          <path d={`M${post.x} ${post.y - 2} L${post.x} ${post.y - 38} L${post.x + 4} ${post.y - 34} L${post.x + 4} ${post.y + 2} Z`} fill="#6b4a2c" stroke="#2f2317" strokeWidth="1.4" />
        </g>
      ))}
    </g>
  );
}

function FenceRect({ area, part }: { area: Rect; part: 'far' | 'near' }) {
  const corners = areaCorners(area);
  const edges = part === 'far' ? [0, 3] : [1, 2];
  return (
    <g pointerEvents="none">
      {edges.map((index) => (
        <FenceEdge key={index} a={corners[index]} b={corners[(index + 1) % 4]} />
      ))}
    </g>
  );
}

/** Клипы загонов: животные не выходят за внутренний контур. */
function PenClips({ pens }: { pens: Array<{ id: string; area: Rect }> }) {
  return (
    <defs>
      {pens.map(({ id, area }) => {
        const insetX = 0.42;
        const insetTop = 0.42;
        const insetBottom = 0.72;
        const a = iso(area.x - 0.5 + insetX, area.y - 0.5 + insetTop);
        const b = iso(area.x + area.w - 0.5 - insetX, area.y - 0.5 + insetTop);
        const c = iso(area.x + area.w - 0.5 - insetX, area.y + area.h - 0.5 - insetBottom);
        const d = iso(area.x - 0.5 + insetX, area.y + area.h - 0.5 - insetBottom);
        const floor = `${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`;
        const lift = 120;
        const raised = `${a.x},${a.y - lift} ${b.x},${b.y - lift} ${c.x},${c.y - lift} ${d.x},${d.y - lift}`;
        return (
          <clipPath key={id} id={`pen-clip-${id}`}>
            <polygon points={floor} />
            <polygon points={raised} />
          </clipPath>
        );
      })}
    </defs>
  );
}

function PenAnimals({ id, kind, count, area }: { id: string; kind: FarmKind; count: number; area: Rect }) {
  const items: ReactNode[] = [];
  const columns = kind === 'chickens' ? 5 : kind === 'pigs' ? 3 : kind === 'goats' ? 4 : 2;
  const rows = Math.max(1, Math.ceil(count / columns));
  const padding = FARM_PEN_PADDING[kind] ?? { x: 0.6, top: 0.45, bottom: 0.9 };
  const usableW = Math.max(0.2, area.w - padding.x * 2);
  const usableH = Math.max(0.2, area.h - padding.top - padding.bottom);
  const stepX = columns > 1 ? usableW / (columns - 1) : 0;
  const stepY = rows > 1 ? usableH / (rows - 1) : 0;
  const offsetX = columns > 1 ? 0 : usableW / 2;
  const offsetY = rows > 1 ? 0 : usableH / 2;

  for (let index = 0; index < count; index += 1) {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const gx = area.x + padding.x + offsetX + col * stepX;
    const gy = area.y + padding.top + offsetY + row * stepY;
    const point = iso(gx, gy);
    const scale = kind === 'chickens' ? 0.66 : kind === 'rabbits' ? 0.84 : 0.98;
    const delay = (index % 7) * 0.9;
    const duration = 7 + (index % 5) * 1.2;

    let animal: ReactNode;
    if (kind === 'pigs') {
      animal = <Pig x={point.x} y={point.y} scale={scale} flip={index % 2 === 0} delay={delay} />;
    } else if (kind === 'goats') {
      animal = <Goat x={point.x} y={point.y} scale={scale} flip={index % 3 === 0} delay={delay} />;
    } else if (kind === 'rabbits') {
      animal = <Rabbit x={point.x} y={point.y} scale={scale} flip={index % 2 === 1} delay={delay} />;
    } else {
      animal = <Chicken x={point.x} y={point.y} scale={scale} flip={index % 2 === 1} brown={index % 3 === 0} delay={delay} />;
    }

    items.push(
      <g
        key={index}
        className="iso-animal-wander"
        style={{ animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
      >
        {animal}
      </g>,
    );
  }
  return <g>{items}</g>;
}

function PenGround({ area }: { area: Rect }) {
  const a = iso(area.x - 0.5, area.y - 0.5);
  const b = iso(area.x + area.w - 0.5, area.y - 0.5);
  const c = iso(area.x + area.w - 0.5, area.y + area.h - 0.5);
  const d = iso(area.x - 0.5, area.y + area.h - 0.5);
  return (
    <g pointerEvents="none">
      <polygon
        points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`}
        fill="#3a3121"
        opacity="0.5"
        stroke="#5f4d33"
        strokeWidth="2"
      />
    </g>
  );
}

/** Три грядки поля: одна геометрия и для земли, и для посадок. */
function bedLayout(area: Rect) {
  return Array.from({ length: 3 }, (_, row) => {
    const y0 = area.y + 0.16 + row * ((area.h - 0.3) / 3);
    const y1 = y0 + (area.h - 0.4) / 3 - 0.2;
    return { y0, y1, y: (y0 + y1) / 2 };
  });
}

function FieldBeds({ area }: { area: Rect }) {
  return (
    <g pointerEvents="none">
      {bedLayout(area).map((bed, row) => {
        const a = iso(area.x - 0.4, bed.y0);
        const b = iso(area.x + area.w - 0.6, bed.y0);
        const c = iso(area.x + area.w - 0.6, bed.y1);
        const d = iso(area.x - 0.4, bed.y1);
        return (
          <g key={row}>
            <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`} fill="#3d2d1e" opacity="0.82" stroke="#5f4830" strokeWidth="1.6" />
            <path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke="#7a5f3a" strokeWidth="2" opacity="0.5" />
          </g>
        );
      })}
    </g>
  );
}

function FieldCrops({ kind, area }: { kind: FarmKind; area: Rect }) {
  const items: ReactNode[] = [];
  const columns = 5;
  const beds = bedLayout(area);
  const x0 = area.x - 0.18;
  const x1 = area.x + area.w - 0.78;
  beds.forEach((bed, row) => {
    for (let col = 0; col < columns; col += 1) {
      const gx = x0 + col * ((x1 - x0) / (columns - 1));
      const point = iso(gx, bed.y);
      const delay = (row * columns + col) * 0.12;
      items.push(<Crop key={`${row}-${col}`} kind={kind} x={point.x} y={point.y} scale={1.08} delay={delay} />);
    }
  });
  return <g>{items}</g>;
}

function Well({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <ellipse cx="0" cy="8" rx="46" ry="18" fill="url(#isoContact)" />
      <path d="M-32 4 Q-32 -16 0 -24 Q32 -16 32 4 Q0 16 -32 4 Z" fill="#3a332a" stroke="#5a4d3d" strokeWidth="3" />
      <ellipse cx="0" cy="-2" rx="24" ry="10" fill="#12302c" stroke="#2f4a45" strokeWidth="2" />
      <ellipse cx="0" cy="-2" rx="16" ry="6" fill="url(#isoWaterShine)" opacity="0.7" />
      <path d="M-27 -16 V-66 M27 -16 V-66" stroke="#6b4a2c" strokeWidth="5" strokeLinecap="round" />
      <path d="M-34 -66 H34" stroke="#7a5533" strokeWidth="6" strokeLinecap="round" />
      <path d="M0 -66 V-42" stroke="#a08a5f" strokeWidth="2.5" />
      <path d="M-10 -42 h20 v10 h-20 z" fill="#5a4730" stroke="#7a5533" strokeWidth="1.5" />
      <path d="M-38 -66 L0 -88 L38 -66 Z" fill="url(#isoRoof)" stroke="#3a4a35" strokeWidth="2.5" strokeLinejoin="round" />
    </g>
  );
}

function Barrel({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <ellipse cx="0" cy="2" rx="17" ry="7" fill="url(#isoShadow)" />
      <path d="M-14 -2 Q-17 -22 0 -28 Q17 -22 14 -2 Q0 4 -14 -2 Z" fill="#5a4028" stroke="#3a2b1d" strokeWidth="2" />
      <path d="M-15 -10 H15 M-14 -20 H14" stroke="#8a6a3f" strokeWidth="3" opacity="0.7" />
      <ellipse cx="0" cy="-27" rx="12" ry="5" fill="#7a5533" stroke="#3a2b1d" strokeWidth="1.5" />
    </g>
  );
}

function Crate({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <ellipse cx="0" cy="2" rx="20" ry="7" fill="url(#isoShadow)" />
      <path d="M-18 -4 L0 4 L18 -4 L18 -22 L0 -14 L-18 -22 Z" fill="#6b4a2c" stroke="#3a2b1d" strokeWidth="2" />
      <path d="M-18 -22 L0 -30 L18 -22 L0 -14 Z" fill="#8a6a3f" stroke="#3a2b1d" strokeWidth="2" />
      <path d="M-10 -8 L-10 -25 M10 -8 L10 -25" stroke="#4a3421" strokeWidth="2.5" opacity="0.8" />
    </g>
  );
}

function toWorld(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  const matrix = svg.getScreenCTM();
  if (!matrix) return { x: 0, y: 0 };
  const local = point.matrixTransform(matrix.inverse());
  return { x: local.x, y: local.y };
}

function gridDelta(from: Point, to: Point): { dx: number; dy: number } {
  const a = fromIso(from.x, from.y);
  const b = fromIso(to.x, to.y);
  return { dx: b.gx - a.gx, dy: b.gy - a.gy };
}

interface FarmZoneProps {
  element: FarmElement;
  selected: boolean;
  onSelect: (id: string) => void;
  onAreaChange: (id: string, area: FarmArea) => void;
  children: (area: FarmArea) => ReactNode;
}

/**
 * Интерактивная зона фермы: выбор, перетаскивание со снапом к сетке и
 * изменение размера ручкой. Клик и перетаскивание разведены по порогу сдвига.
 */
function FarmZone({ element, selected, onSelect, onAreaChange, children }: FarmZoneProps) {
  const base = clampFarmArea(element.area);
  const [preview, setPreview] = useState<FarmArea | null>(null);
  const [dragging, setDragging] = useState(false);
  const gestureRef = useRef<{
    mode: 'move' | 'resize';
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startArea: FarmArea;
    startWorld: Point;
    svg: SVGSVGElement;
    scene: Element | null;
    moved: boolean;
  } | null>(null);
  const lastRef = useRef<FarmArea | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const area = preview ?? base;
  const center = iso(area.x + (area.w - 1) / 2, area.y + (area.h - 1) / 2);
  const corners = areaCorners(area);
  const hit = corners.map((point) => `${point.x},${point.y}`).join(' ');
  const resizeCorner = corners[2];
  const isAnimal = isAnimalKind(element.kind);

  useEffect(
    () => () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    },
    [],
  );

  const beginGesture = (event: ReactPointerEvent<SVGGElement>, mode: 'move' | 'resize') => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    const pointerId = event.pointerId;
    gestureRef.current = {
      mode,
      pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startArea: base,
      startWorld: toWorld(svg, event.clientX, event.clientY),
      svg,
      scene: svg.closest('.iso-scene'),
      moved: false,
    };
    lastRef.current = base;

    const finish = (cancelled: boolean) => {
      cleanup();
      const gesture = gestureRef.current;
      const last = lastRef.current;
      gestureRef.current = null;
      lastRef.current = null;
      setDragging(false);
      setPreview(null);
      if (!gesture || cancelled) return;
      if (gesture.moved) {
        if (last) onAreaChange(element.id, last);
        return;
      }
      onSelect(element.id);
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || moveEvent.pointerId !== gesture.pointerId) return;
      if (!gesture.moved) {
        const dx = moveEvent.clientX - gesture.startClientX;
        const dy = moveEvent.clientY - gesture.startClientY;
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        gesture.moved = true;
        setDragging(true);
        gesture.scene?.classList.add('is-object-dragging');
      }
      const world = toWorld(gesture.svg, moveEvent.clientX, moveEvent.clientY);
      const delta = gridDelta(gesture.startWorld, world);
      let next: FarmArea;
      if (gesture.mode === 'move') {
        next = clampFarmArea({
          x: gesture.startArea.x + delta.dx,
          y: gesture.startArea.y + delta.dy,
          w: gesture.startArea.w,
          h: gesture.startArea.h,
        });
      } else {
        next = clampFarmArea({
          x: gesture.startArea.x,
          y: gesture.startArea.y,
          w: gesture.startArea.w + delta.dx,
          h: gesture.startArea.h + delta.dy,
        });
      }
      lastRef.current = next;
      setPreview(next);
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      finish(false);
    };
    const onPointerCancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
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
      const scene = gestureRef.current?.scene;
      scene?.classList.remove('is-object-dragging');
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
      className={`iso-obj farm-zone${selected ? ' is-selected' : ''}${dragging ? ' is-dragging' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={element.title}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(element.id);
        }
      }}
    >
      <g className="iso-art" transform={`translate(${center.x},${center.y})`}>
        <g transform={`translate(${-center.x},${-center.y})`}>
          {children(area)}
          {isAnimal ? (
            <g clipPath={`url(#pen-clip-${element.id})`}>
              <PenAnimals id={element.id} kind={element.kind} count={element.count} area={area} />
            </g>
          ) : null}
        </g>
      </g>
      <polygon
        className="iso-hit"
        points={hit}
        onPointerDown={(event) => beginGesture(event, 'move')}
      />
      {selected ? (
        <>
          <polygon className="farm-zone-outline" points={hit} />
          <circle
            className="farm-resize-handle"
            cx={resizeCorner.x}
            cy={resizeCorner.y}
            r={HANDLE_R}
            onPointerDown={(event) => beginGesture(event, 'resize')}
          />
        </>
      ) : null}
    </g>
  );
}

export function FarmScene() {
  const data = useGameStore((state) => state.data);
  const selection = useGameStore((state) => state.selection);
  const select = useGameStore((state) => state.select);
  const setScreen = useGameStore((state) => state.setScreen);
  const quality = useGameStore((state) => state.quality);
  const setFarmArea = useGameStore((state) => state.setFarmArea);
  const addFarmElement = useGameStore((state) => state.addFarmElement);

  const [addKind, setAddKind] = useState<FarmKind>('pigs');

  const farmPlan = planById(data.entries, 'farm');
  const progress = farmPlan ? planPercent(farmPlan) : 0;

  const selected = (id: string) => selection?.type === 'farm' && selection.id === id;

  const animals = data.farm.filter((element) => isAnimalKind(element.kind));
  const plants = data.farm.filter((element) => !isAnimalKind(element.kind));
  const areas = data.farm.map((element) => clampFarmArea(element.area));

  const zones: Array<{ depth: number; node: ReactNode }> = [];

  const renderZone = (element: FarmElement) => {
    const area = clampFarmArea(element.area);
    zones.push({
      depth: isoDepth(area.x + area.w, area.y + area.h) + 2,
      node: (
        <FarmZone
          key={element.id}
          element={element}
          selected={selected(element.id)}
          onSelect={(id) => select({ type: 'farm', id })}
          onAreaChange={setFarmArea}
        >
          {(current) =>
            isAnimalKind(element.kind) ? (
              <>
                <PenGround area={current} />
                <FenceRect area={current} part="far" />
                <FenceRect area={current} part="near" />
              </>
            ) : (
              <>
                <FieldBeds area={current} />
                <FieldCrops kind={element.kind} area={current} />
              </>
            )
          }
        </FarmZone>
      ),
    });
  };

  animals.forEach(renderZone);
  plants.forEach(renderZone);

  const wellPoint = iso(12.2, 10.4);
  const center = iso((GRID_W - 1) / 2, (GRID_H - 1) / 2);
  const pond = findPondSpot(areas);
  const pondPoint = pond ? iso(pond.gx, pond.gy) : null;
  const braziers: Array<[number, number, number]> = [
    [10.6, 11.4, 210],
    [17.4, 7.6, 190],
    [14.6, 14.2, 180],
  ];

  // Тёмные силуэты свода пещеры сверху и снизу кадра (мировые координаты).
  const vaultTop = (() => {
    const pts = ['-2400,-1300', '2800,-1300'];
    const n = 16;
    for (let i = n; i >= 0; i -= 1) {
      const x = -2400 + (5200 * i) / n;
      const y = -80 + isoHash(i, 61, 73) * 260;
      pts.push(`${x},${y}`);
    }
    return pts.join(' ');
  })();
  const vaultBottom = (() => {
    const pts = ['-2400,2700', '2800,2700'];
    const n = 16;
    for (let i = 0; i <= n; i += 1) {
      const x = -2400 + (5200 * i) / n;
      const y = 1560 + isoHash(i, 67, 79) * 300;
      pts.push(`${x},${y}`);
    }
    return pts.join(' ');
  })();

  return (
    <div className="farm-scene">
      <div className="farm-toolbar">
        <button type="button" className="btn btn-ghost" onClick={() => setScreen('cave')}>
          ← В пещеру Трима
        </button>
        <div className="farm-heading">
          <h2>Ферма Трима</h2>
          <span className={`farm-progress${progress < 100 ? ' is-building' : ''}`}>
            {progress < 100 ? `Стройка · ${progress}%` : 'Построено · 100%'}
          </span>
        </div>
        <div className="farm-meta">
          <span>
            Элементов: <b>{data.farm.length}</b>
          </span>
        </div>
        <div className="farm-add">
          <select
            className="field-input"
            value={addKind}
            aria-label="Вид новой зоны"
            onChange={(event) => setAddKind(event.target.value as FarmKind)}
          >
            {(Object.keys(FARM_KIND_LABEL) as FarmKind[]).map((kind) => (
              <option key={kind} value={kind}>
                {FARM_KIND_LABEL[kind]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-small btn-primary"
            onClick={() => {
              const id = addFarmElement(addKind);
              select({ type: 'farm', id });
            }}
          >
            + Добавить
          </button>
        </div>
      </div>

      <div className="farm-canvas">
        <IsoStage
          gridW={GRID_W}
          gridH={GRID_H}
          className="farm-iso"
          initialScale={window.innerWidth < 900 ? 1.0 : 0.62}
          backdrop={<IsoDefs />}
          backdropImage={{ src: CAVE_IMAGE, rect: FARM_BACKDROP, tint: 0.14 }}
          hint="Колесо мыши или щипок — масштаб. Перетаскивайте зоны, тяните ручку, чтобы изменить размер. Клик открывает панель."
        >
          <PenClips pens={animals.map((element) => ({ id: element.id, area: clampFarmArea(element.area) }))} />

          {/* Силуэты свода пещеры по краям кадра. */}
          <g pointerEvents="none" aria-hidden="true">
            <polygon points={vaultTop} fill="url(#caveVaultTop)" />
            <polygon points={vaultBottom} fill="url(#caveVaultBottom)" />
          </g>

          <FarmGround areas={areas} />

          <g className="iso-decor" pointerEvents="none">
            <Well x={wellPoint.x} y={wellPoint.y} scale={1} />

            <CaveRock x={iso(0.6, 1.4).x} y={iso(0.6, 1.4).y} scale={1.25} />
            <CaveRock x={iso(22.6, 1.6).x} y={iso(22.6, 1.6).y} scale={1.1} flip />
            <CaveRock x={iso(1.2, 16.4).x} y={iso(1.2, 16.4).y} scale={1.2} />
            <CaveRock x={iso(21.6, 15.4).x} y={iso(21.6, 15.4).y} scale={1.05} flip />

            <MushroomCluster x={iso(1.8, 11.4).x} y={iso(1.8, 11.4).y} scale={1.05} delay={0.4} />
            <MushroomCluster x={iso(21.4, 12.4).x} y={iso(21.4, 12.4).y} scale={0.95} delay={1.3} />
            <MushroomCluster x={iso(15.4, 1.4).x} y={iso(15.4, 1.4).y} scale={0.85} delay={0.8} />
            <MushroomCluster x={iso(6.4, 16.6).x} y={iso(6.4, 16.6).y} scale={0.9} delay={1.8} />

            <Crystal x={iso(1.4, 6.2).x} y={iso(1.4, 6.2).y} scale={0.95} delay={0.5} />
            <Crystal x={iso(22.4, 8.4).x} y={iso(22.4, 8.4).y} scale={0.85} delay={1.5} />
            <Crystal x={iso(13.4, 16.8).x} y={iso(13.4, 16.8).y} scale={0.8} delay={2.2} />

            <Brazier x={iso(10.6, 11.4).x} y={iso(10.6, 11.4).y} scale={1} />
            <Brazier x={iso(17.4, 7.6).x} y={iso(17.4, 7.6).y} scale={0.95} delay={1.4} />
            <Brazier x={iso(14.6, 14.2).x} y={iso(14.6, 14.2).y} scale={0.9} delay={2.4} />

            <Barrel x={iso(17.6, 4.6).x} y={iso(17.6, 4.6).y} scale={0.9} />
            <Barrel x={iso(18.2, 4.2).x} y={iso(18.2, 4.2).y} scale={0.78} />
            <Crate x={iso(17.4, 5.4).x} y={iso(17.4, 5.4).y} scale={0.9} />
            <HayBale x={iso(14.4, 4.6).x} y={iso(14.4, 4.6).y} scale={0.9} />
            <HayBale x={iso(6.6, 5.6).x} y={iso(6.6, 5.6).y} scale={0.85} />

            {/* Свисающие сталактиты у верхнего свода. */}
            {[-950, -380, 260, 900, 1560].map((sx, i) => (
              <Stalactite
                key={`stal-${i}`}
                x={sx}
                y={-40 - isoHash(i, 81, 89) * 160}
                scale={0.6 + isoHash(i, 83, 91) * 0.8}
                length={130 + isoHash(i, 87, 93) * 170}
              />
            ))}
          </g>

          <LightShafts rect={FARM_BACKDROP} />

          {zones.sort((a, b) => a.depth - b.depth).map((zone) => zone.node)}

          {/* Виньетка поля: фокус в центре, края уходят в тень. */}
          <ellipse
            cx={center.x}
            cy={center.y}
            rx={1500}
            ry={760}
            fill="url(#farmVignette)"
            opacity="0.9"
            pointerEvents="none"
          />

          <g className="iso-lights" pointerEvents="none">
            <ellipse cx={iso(11.5, 10.6).x} cy={iso(11.5, 10.6).y} rx={300} ry={140} fill="url(#isoGlowAmber)" opacity="0.14" />
            {/* Тёплые пятна света от факелов на земле. */}
            {braziers.map(([bx, by, rx], i) => (
              <ellipse key={`brazier-glow-${i}`} cx={iso(bx, by).x} cy={iso(bx, by).y + 6} rx={rx} ry={rx * 0.45} fill="url(#isoGlowAmber)" opacity="0.1" />
            ))}
            {/* Холодный контр-свет от пруда. */}
            {pondPoint ? (
              <ellipse cx={pondPoint.x} cy={pondPoint.y} rx={300} ry={135} fill="url(#isoGlowTeal)" opacity="0.08" />
            ) : null}
          </g>

          {quality !== 'low' ? (
            <g className="iso-ambient" pointerEvents="none">
              {Array.from({ length: 16 }, (_, index) => {
                const point = iso(1 + ((index * 7) % 22), 1 + ((index * 5) % 16));
                return (
                  <circle
                    key={index}
                    cx={point.x}
                    cy={point.y - 40 - (index % 4) * 22}
                    r={1.6 + (index % 3) * 0.7}
                    fill="#f0d9a0"
                    opacity="0.45"
                    className="mote"
                    style={{ animationDelay: `${index * 1.1}s`, animationDuration: `${12 + (index % 5) * 2}s` }}
                  />
                );
              })}
            </g>
          ) : null}
        </IsoStage>
      </div>
    </div>
  );
}
