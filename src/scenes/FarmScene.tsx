import { type ReactNode } from 'react';
import { useGameStore } from '../store';
import { projectPercent } from '../data';
import type { FarmElement, FarmKind } from '../types';
import { IsoStage } from './iso/IsoStage';
import { IsoZone } from './iso/IsoZone';
import { IsoDefs } from './iso/IsoDefs';
import { LightShafts } from './iso/LightShafts';
import { CAVE_IMAGE, FARM_BACKDROP } from './iso/backdrop';
import { fromIso, iso, isoDepth, isoHash, type Point } from './iso/iso';
import { SceneIcon } from './iso/SceneIcon';
import { FARM_ICON_DEFAULT_SIZE } from './iso/zoneIcons';
import {
  Brazier,
  CaveRock,
  Chicken,
  Crop,
  Crystal,
  Goat,
  HayBale,
  MushroomCluster,
  Pig,
  Rabbit,
} from './iso/FarmArt';

const GRID_W = 24;
const GRID_H = 18;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PENS: Record<string, Rect> = {
  pigs: { x: 4, y: 3, w: 4, h: 3 },
  goats: { x: 10, y: 2, w: 4, h: 3 },
  rabbits: { x: 3, y: 8, w: 3, h: 2 },
  chickens: { x: 16, y: 6, w: 5, h: 3 },
};

/**
 * Отступы сетки животных от краёв загона. Нижний отступ заметно больше:
 * ближний забор рисуется поверх животных, и спрайты не должны в него упираться.
 */
const PEN_PADDING: Record<string, { x: number; top: number; bottom: number }> = {
  pigs: { x: 0.62, top: 0.45, bottom: 1.0 },
  goats: { x: 0.62, top: 0.45, bottom: 1.0 },
  rabbits: { x: 0.5, top: 0.35, bottom: 0.8 },
  chickens: { x: 0.58, top: 0.4, bottom: 1.1 },
};

const FIELDS: Record<string, Rect> = {
  potatoes: { x: 7, y: 8, w: 3, h: 3 },
  beets: { x: 11, y: 9, w: 3, h: 3 },
  carrots: { x: 8, y: 13, w: 3, h: 3 },
  mushrooms: { x: 4, y: 13, w: 3, h: 3 },
};

const SHED: Rect = { x: 19, y: 3, w: 2, h: 2 };

const PATH_SEGMENTS: Array<Array<[number, number]>> = [
  [[11, 17], [11, 12]],
  [[11, 12], [16, 9]],
  [[16, 9], [19, 5]],
  [[11, 12], [8, 10]],
  [[8, 10], [6, 6]],
  [[16, 9], [13, 6]],
  [[13, 6], [12, 4]],
  [[8, 10], [4, 9]],
  [[6, 6], [10, 4]],
  [[11, 12], [12, 14]],
  [[11, 12], [14, 12]],
];

function inside(rect: Rect, gx: number, gy: number): boolean {
  return gx >= rect.x && gx < rect.x + rect.w && gy >= rect.y && gy < rect.y + rect.h;
}

function insideAny(rects: Rect[], gx: number, gy: number): boolean {
  return rects.some((rect) => inside(rect, gx, gy));
}

/** Земляная терраса фермы с мшистыми пятнами и тропами. */
function FarmGround() {
  const outer = [
    iso(-1.6, -1.6),
    iso(GRID_W + 0.6, -1.6),
    iso(GRID_W + 0.6, GRID_H + 0.6),
    iso(-1.6, GRID_H + 0.6),
  ];
  const soil = [
    iso(-0.9, -0.9),
    iso(GRID_W - 0.1, -0.9),
    iso(GRID_W - 0.1, GRID_H - 0.1),
    iso(-0.9, GRID_H - 0.1),
  ];
  const center = iso((GRID_W - 1) / 2, (GRID_H - 1) / 2);

  return (
    <g pointerEvents="none">
      <ellipse cx={center.x} cy={center.y + 160} rx={1720} ry={520} fill="url(#isoContact)" opacity="0.8" />
      <polygon
        points={outer.map((point) => `${point.x},${point.y}`).join(' ')}
        fill="#1a1d15"
        stroke="#2b2c1e"
        strokeWidth="10"
        strokeLinejoin="round"
      />
      <polygon
        points={soil.map((point) => `${point.x},${point.y}`).join(' ')}
        fill="url(#farmSoil)"
        stroke="#5b4a30"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <polygon
        points={soil.map((point) => `${point.x},${point.y}`).join(' ')}
        fill="none"
        stroke="url(#farmRim)"
        strokeWidth="16"
        strokeLinejoin="round"
        opacity="0.55"
      />

      {PATH_SEGMENTS.map((segment, index) => {
        const from = iso(segment[0][0], segment[0][1]);
        const to = iso(segment[segment.length - 1][0], segment[segment.length - 1][1]);
        const d = `M${from.x} ${from.y} L${to.x} ${to.y}`;
        return (
          <g key={index}>
            <path d={d} fill="none" stroke="#3a2f1e" strokeWidth="52" strokeLinecap="round" opacity="0.5" />
            <path d={d} fill="none" stroke="url(#farmPath)" strokeWidth="38" strokeLinecap="round" opacity="0.62" />
            <path d={d} fill="none" stroke="#b09a6a" strokeWidth="8" strokeLinecap="round" opacity="0.14" />
          </g>
        );
      })}

      {Array.from({ length: 54 }, (_, index) => {
        const gx = -0.4 + isoHash(index, 3, 41) * (GRID_W + 0.2);
        const gy = -0.4 + isoHash(index, 9, 43) * (GRID_H + 0.2);
        if (insideAny(Object.values(PENS), gx, gy) || insideAny(Object.values(FIELDS), gx, gy)) return null;
        const point = iso(gx, gy);
        const size = 16 + isoHash(index, 5, 47) * 26;
        return (
          <g key={`moss-${index}`} transform={`translate(${point.x},${point.y})`}>
            <ellipse cx="0" cy="0" rx={size} ry={size * 0.42} fill="#3d4a2c" opacity="0.35" />
            <ellipse cx={size * 0.3} cy={-size * 0.16} rx={size * 0.5} ry={size * 0.22} fill="#556b39" opacity="0.22" />
          </g>
        );
      })}

      {/* Камни и тёмные пятна земли, чтобы платформа не выглядела плоской. */}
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

function FenceRect({ rect, part }: { rect: Rect; part: 'far' | 'near' }) {
  const corners = [
    iso(rect.x - 0.4, rect.y - 0.4),
    iso(rect.x + rect.w - 0.6, rect.y - 0.4),
    iso(rect.x + rect.w - 0.6, rect.y + rect.h - 0.6),
    iso(rect.x - 0.4, rect.y + rect.h - 0.6),
  ];
  // Дальние рёбра (0 и 3) стоят за животными, ближние (1 и 2) — перед ними.
  const edges = part === 'far' ? [0, 3] : [1, 2];
  return (
    <g pointerEvents="none">
      {edges.map((index) => (
        <FenceEdge key={index} a={corners[index]} b={corners[(index + 1) % 4]} />
      ))}
    </g>
  );
}

/**
 * Клипы загонов объявлены в корне сцены: их координаты совпадают с мировыми,
 * поэтому животные не могут выйти за внутренний контур загона.
 */
function PenClips() {
  return (
    <defs>
      {(Object.keys(PENS) as Array<keyof typeof PENS>).map((id) => {
        const rect = PENS[id];
        const insetX = 0.42;
        const insetTop = 0.42;
        const insetBottom = 0.72;
        const a = iso(rect.x - 0.5 + insetX, rect.y - 0.5 + insetTop);
        const b = iso(rect.x + rect.w - 0.5 - insetX, rect.y - 0.5 + insetTop);
        const c = iso(rect.x + rect.w - 0.5 - insetX, rect.y + rect.h - 0.5 - insetBottom);
        const d = iso(rect.x - 0.5 + insetX, rect.y + rect.h - 0.5 - insetBottom);
        const floor = `${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`;
        // Вторая копия контура поднята вверх: клип становится объёмным и не срезает туловища.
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

function PenAnimals({ id, count, rect }: { id: string; count: number; rect: Rect }) {
  const items: ReactNode[] = [];
  const columns = id === 'chickens' ? 5 : id === 'pigs' ? 3 : id === 'goats' ? 4 : 2;
  const rows = Math.max(1, Math.ceil(count / columns));
  const padding = PEN_PADDING[id] ?? { x: 0.6, top: 0.45, bottom: 0.9 };
  const usableW = Math.max(0.2, rect.w - padding.x * 2);
  const usableH = Math.max(0.2, rect.h - padding.top - padding.bottom);
  const stepX = columns > 1 ? usableW / (columns - 1) : 0;
  const stepY = rows > 1 ? usableH / (rows - 1) : 0;
  const offsetX = columns > 1 ? 0 : usableW / 2;
  const offsetY = rows > 1 ? 0 : usableH / 2;

  for (let index = 0; index < count; index += 1) {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const gx = rect.x + padding.x + offsetX + col * stepX;
    const gy = rect.y + padding.top + offsetY + row * stepY;
    const point = iso(gx, gy);
    const scale = id === 'chickens' ? 0.66 : id === 'rabbits' ? 0.84 : 0.98;
    const delay = (index % 7) * 0.9;
    const duration = 7 + (index % 5) * 1.2;

    let animal: ReactNode;
    if (id === 'pigs') {
      animal = <Pig x={point.x} y={point.y} scale={scale} flip={index % 2 === 0} delay={delay} />;
    } else if (id === 'goats') {
      animal = <Goat x={point.x} y={point.y} scale={scale} flip={index % 3 === 0} delay={delay} />;
    } else if (id === 'rabbits') {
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

function PenGround({ rect }: { rect: Rect }) {
  const a = iso(rect.x - 0.5, rect.y - 0.5);
  const b = iso(rect.x + rect.w - 0.5, rect.y - 0.5);
  const c = iso(rect.x + rect.w - 0.5, rect.y + rect.h - 0.5);
  const d = iso(rect.x - 0.5, rect.y + rect.h - 0.5);
  return (
    <g pointerEvents="none">
      <polygon
        points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`}
        fill="#3a3121"
        opacity="0.5"
        stroke="#5f4d33"
        strokeWidth="2"
      />
      {Array.from({ length: 6 }, (_, index) => {
        const point = iso(rect.x + 0.4 + (index % 3) * 1.1, rect.y + 0.6 + Math.floor(index / 3) * 1.1);
        return <ellipse key={index} cx={point.x} cy={point.y} rx={24} ry={9} fill="#6b5a32" opacity="0.3" />;
      })}
    </g>
  );
}

/** Три грядки поля: одна геометрия и для земли, и для посадок. */
function bedLayout(rect: Rect) {
  return Array.from({ length: 3 }, (_, row) => {
    const y0 = rect.y + 0.16 + row * ((rect.h - 0.3) / 3);
    const y1 = y0 + (rect.h - 0.4) / 3 - 0.2;
    return { y0, y1, y: (y0 + y1) / 2 };
  });
}

function FieldBeds({ rect }: { rect: Rect }) {
  return (
    <g pointerEvents="none">
      {bedLayout(rect).map((bed, row) => {
        const a = iso(rect.x - 0.4, bed.y0);
        const b = iso(rect.x + rect.w - 0.6, bed.y0);
        const c = iso(rect.x + rect.w - 0.6, bed.y1);
        const d = iso(rect.x - 0.4, bed.y1);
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

function FieldCrops({ kind, rect }: { kind: FarmKind; rect: Rect }) {
  const items: ReactNode[] = [];
  const columns = 5;
  const beds = bedLayout(rect);
  const x0 = rect.x - 0.18;
  const x1 = rect.x + rect.w - 0.78;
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

export function FarmScene() {
  const data = useGameStore((state) => state.data);
  const selection = useGameStore((state) => state.selection);
  const select = useGameStore((state) => state.select);
  const setScreen = useGameStore((state) => state.setScreen);
  const quality = useGameStore((state) => state.quality);
  const moveCaveObject = useGameStore((state) => state.moveCaveObject);

  const farmProject = data.projects.find((project) => project.id === 'farm');
  const progress = farmProject ? projectPercent(farmProject) : 0;
  const building = progress < 100;

  const elementById = new Map<string, FarmElement>();
  data.farm.forEach((element) => elementById.set(element.id, element));

  const selected = (id: string) => selection?.type === 'farm' && selection.id === id;
  const zoneProps = (id: string) => {
    const element = elementById.get(id);
    return {
      id,
      title: element?.title ?? id,
      subtitle: element ? `${element.count} ${element.countLabel}` : undefined,
      selected: selected(id),
      onSelect: (nextId: string) => select({ type: 'farm', id: nextId }),
    };
  };

  const zones: Array<{ depth: number; node: ReactNode }> = [];

  (Object.keys(PENS) as Array<keyof typeof PENS>).forEach((id) => {
    const rect = PENS[id];
    const element = elementById.get(id);
    const gx = rect.x + (rect.w - 1) / 2;
    const gy = rect.y + (rect.h - 1) / 2;
    const point = iso(gx, gy);
    const height = (rect.w + rect.h) * 26 + 120;
    const props = zoneProps(id);
    zones.push({
      depth: isoDepth(rect.x + rect.w, rect.y + rect.h) + 2,
      node: (
        <IsoZone key={id} x={point.x} y={point.y} width={(rect.w + rect.h) * 52} height={height} {...props}>
          <g transform={`translate(${-point.x},${-point.y})`}>
            <PenGround rect={rect} />
            <FenceRect rect={rect} part="far" />
            <g clipPath={`url(#pen-clip-${id})`}>
              <PenAnimals id={id} count={element?.count ?? 0} rect={rect} />
            </g>
            <FenceRect rect={rect} part="near" />
          </g>
        </IsoZone>
      ),
    });
  });

  (Object.keys(FIELDS) as Array<keyof typeof FIELDS>).forEach((id) => {
    const rect = FIELDS[id];
    const element = elementById.get(id);
    const gx = rect.x + (rect.w - 1) / 2;
    const gy = rect.y + (rect.h - 1) / 2;
    const point = iso(gx, gy);
    const height = (rect.w + rect.h) * 24 + 90;
    const props = zoneProps(id);
    zones.push({
      depth: isoDepth(rect.x + rect.w, rect.y + rect.h) + 2,
      node: (
        <IsoZone key={id} x={point.x} y={point.y} width={(rect.w + rect.h) * 46} height={height} {...props}>
          <g transform={`translate(${-point.x},${-point.y})`}>
            <FieldBeds rect={rect} />
            <FieldCrops kind={(element?.kind ?? id) as FarmKind} rect={rect} />
          </g>
        </IsoZone>
      ),
    });
  });

  // Значок проекта фермы живёт в общем хранилище раскладки: его можно
  // перетащить в любое место сцены, а не только к сараю.
  const barnFallback = iso(SHED.x + 0.5, SHED.y + 0.5);
  const barnPlacement = data.caveLayout['farm-project'] ?? {
    x: barnFallback.x,
    y: barnFallback.y,
  };
  const barnIcon = data.caveIcons['farm-project'] ?? farmProject?.icon;
  const barnIconSize = barnIcon?.size ?? FARM_ICON_DEFAULT_SIZE;
  const barnZoneWidth = Math.max(220, barnIconSize + 40);
  const barnZoneHeight = Math.max(210, barnIconSize + 50);
  const barnGrid = fromIso(barnPlacement.x, barnPlacement.y);
  zones.push({
    depth: isoDepth(barnGrid.gx, barnGrid.gy) + 4,
    node: (
      <IsoZone
        key="barn"
        id="farm-project"
        x={barnPlacement.x}
        y={barnPlacement.y}
        width={barnZoneWidth}
        height={barnZoneHeight}
        title="Ферма Трима"
        subtitle={building ? `Проект · ${progress}%` : 'Проект завершён'}
        selected={selection?.type === 'project' && selection.id === 'farm'}
        pinned={barnPlacement.pinned}
        draggable
        onSelect={() => select({ type: 'project', id: 'farm' })}
        onMove={moveCaveObject}
      >
        <ellipse cx={0} cy={6} rx={72} ry={24} fill="url(#isoContact)" />
        <SceneIcon icon={barnIcon} fallback="barn" defaultSize={FARM_ICON_DEFAULT_SIZE} />
      </IsoZone>
    ),
  });

  const wellPoint = iso(12.2, 10.4);

  return (
    <div className="farm-scene">
      <div className="farm-toolbar">
        <button type="button" className="btn btn-ghost" onClick={() => setScreen('cave')}>
          ← В пещеру Трима
        </button>
        <div className="farm-heading">
          <h2>Ферма Трима</h2>
          <span className={`farm-progress${building ? ' is-building' : ''}`}>
            {building ? `Стройка · ${progress}%` : 'Построено · 100%'}
          </span>
        </div>
        <div className="farm-meta">
          <span>
            Элементов: <b>{data.farm.length}</b>
          </span>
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
          hint="Колесо мыши или щипок — масштаб. Нажмите на загон или грядку, чтобы изменить количество и суточную продукцию."
        >
          <PenClips />
          <FarmGround />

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
          </g>

          <LightShafts rect={FARM_BACKDROP} />

          {zones.sort((a, b) => a.depth - b.depth).map((zone) => zone.node)}

          {building ? (
            <g
              className="iso-building-sign"
              transform={`translate(${barnPlacement.x}, ${barnPlacement.y - barnIconSize - 40})`}
              pointerEvents="none"
            >
              <rect x="-96" y="-22" width="192" height="36" rx="8" fill="rgba(10,9,7,0.86)" stroke="rgba(201,162,39,0.4)" />
              <text textAnchor="middle" y="2" fill="#e8dcc0" fontSize="19" letterSpacing="0.04em">
                Идёт стройка · {progress}%
              </text>
            </g>
          ) : null}

          <g className="iso-lights" pointerEvents="none">
            <ellipse cx={iso(11.5, 10.6).x} cy={iso(11.5, 10.6).y} rx={300} ry={140} fill="url(#isoGlowAmber)" opacity="0.14" />
            <ellipse cx={barnPlacement.x} cy={barnPlacement.y - 40} rx={240} ry={120} fill="url(#isoGlowAmber)" opacity="0.1" />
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
