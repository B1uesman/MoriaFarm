import type { ReactNode } from 'react';
import { useGameStore } from '../store';
import { projectPercent } from '../data';
import { clampPlacement, type CavePlacement } from '../caveLayout';
import { IsoStage } from './iso/IsoStage';
import { IsoZone } from './iso/IsoZone';
import { IsoDefs } from './iso/IsoDefs';
import { LightShafts } from './iso/LightShafts';
import { CAVE_BACKDROP, CAVE_IMAGE } from './iso/backdrop';
import { isoDepth } from './iso/iso';
import { SceneIcon } from './iso/SceneIcon';
import {
  CAVE_ART,
  CAVE_ICON_DEFAULT_SIZE,
  PROJECT_ICON_FALLBACK,
  type CaveArt,
} from './iso/zoneIcons';

const GRID_W = 26;
const GRID_H = 20;
const ZONE_W = 224;
const ZONE_H = 268;

function toGrid(x: number, y: number): [number, number] {
  return [(x + 2 * y) / 128, (2 * y - x) / 128];
}

function CaveAtmosphere({ quality }: { quality: string }) {
  const detailed = quality !== 'low';
  return (
    <g className="iso-atmosphere" pointerEvents="none" aria-hidden="true">
      <ellipse cx={620} cy={1240} rx={820} ry={200} fill="url(#isoFog)" opacity="0.45" />
      <ellipse cx={1360} cy={1330} rx={640} ry={160} fill="url(#isoFog)" opacity="0.4" />

      {detailed
        ? Array.from({ length: 16 }, (_, index) => {
            const x = -420 + ((index * 173) % 2200);
            const y = 120 + ((index * 251) % 1180);
            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r={1.5 + (index % 3) * 0.7}
                fill="#f4dda6"
                opacity="0.38"
                className="mote"
                style={{ animationDelay: `${index * 0.9}s`, animationDuration: `${13 + (index % 5) * 2}s` }}
              />
            );
          })
        : null}
    </g>
  );
}

export function CaveScene() {
  const data = useGameStore((state) => state.data);
  const selection = useGameStore((state) => state.selection);
  const select = useGameStore((state) => state.select);
  const quality = useGameStore((state) => state.quality);
  const moveCaveObject = useGameStore((state) => state.moveCaveObject);

  const percentOf = (id?: string) => {
    const project = id ? data.projects.find((item) => item.id === id) : undefined;
    return project ? projectPercent(project) : 0;
  };

  const objectById = (id: string) => data.cave.find((item) => item.id === id);
  const titleOf = (id: string) => objectById(id)?.title ?? id;
  const subtitleOf = (id: string) => objectById(id)?.subtitle ?? '';
  const selectedId = selection?.type === 'cave' ? selection.id : undefined;
  const onSelect = (id: string) => select({ type: 'cave', id });

  const layoutFor = (id: string, fallback: CavePlacement): CavePlacement =>
    clampPlacement(data.caveLayout[id] ?? fallback);

  const zones: Array<{ depth: number; node: ReactNode }> = [];

  const addZone = (
    id: string,
    placement: CavePlacement,
    art: CaveArt,
    title: string,
    subtitle: string,
    extraDepth = 2,
  ) => {
    const [gx, gy] = toGrid(placement.x, placement.y);
    const iconSize = data.caveIcons[id]?.size ?? CAVE_ICON_DEFAULT_SIZE;
    zones.push({
      depth: isoDepth(gx, gy) + extraDepth,
      node: (
        <IsoZone
          key={id}
          id={id}
          x={placement.x}
          y={placement.y}
          width={ZONE_W}
          height={ZONE_H}
          title={title}
          subtitle={subtitle}
          selected={selectedId === id}
          pinned={placement.pinned}
          draggable
          auraWidth={Math.max(180, iconSize + 40)}
          onSelect={onSelect}
          onMove={moveCaveObject}
        >
          <ellipse cx={0} cy={6} rx={96} ry={30} fill="url(#isoContact)" />
          <SceneIcon
            icon={data.caveIcons[id]}
            fallback={art.icon}
            defaultSize={CAVE_ICON_DEFAULT_SIZE}
            tone={art.tone}
          />
        </IsoZone>
      ),
    });
  };

  data.cave.forEach((object) => {
    const art = CAVE_ART[object.id] ?? { icon: 'hall', tone: 'amber' };
    const fallback: CavePlacement = { x: object.x * 10, y: object.y * 10 };
    addZone(object.id, layoutFor(object.id, fallback), art, object.title, object.subtitle);
  });

  data.projects
    .filter((project) => project.custom)
    .forEach((project, index) => {
      const percent = projectPercent(project);
      // Значок не привязан к плоскостям фона: новая точка — просто свободное
      // место рядом с центром, дальше проект можно перетащить куда угодно.
      const fallback: CavePlacement = {
        x: -160 + (index % 5) * 240,
        y: 320 + Math.floor(index / 5) * 200,
      };
      const placement = layoutFor(project.id, fallback);
      const [gx, gy] = toGrid(placement.x, placement.y);
      const iconSize = project.icon?.size ?? CAVE_ICON_DEFAULT_SIZE;
      zones.push({
        depth: isoDepth(gx, gy) + 2,
        node: (
          <IsoZone
            key={project.id}
            id={project.id}
            x={placement.x}
            y={placement.y}
            width={ZONE_W}
            height={ZONE_H}
            title={project.title}
            subtitle={`${percent}% · ${project.currentStep}/${project.steps}`}
            selected={selection?.type === 'project' && selection.id === project.id}
            pinned={placement.pinned}
            draggable
            auraWidth={Math.max(180, iconSize + 40)}
            onSelect={(id) => select({ type: 'project', id })}
            onMove={moveCaveObject}
          >
            <ellipse cx={0} cy={6} rx={96} ry={30} fill="url(#isoContact)" />
            <SceneIcon
              icon={project.icon}
              fallback={PROJECT_ICON_FALLBACK[project.category] ?? 'smithy'}
              defaultSize={CAVE_ICON_DEFAULT_SIZE}
            />
          </IsoZone>
        ),
      });
    });

  return (
    <div className="cave-scene iso-cave">
      <IsoStage
        gridW={GRID_W}
        gridH={GRID_H}
        className="cave-iso"
        initialScale={window.innerWidth < 900 ? 1.0 : 1.04}
        backdrop={<IsoDefs />}
        backdropImage={{ src: CAVE_IMAGE, rect: CAVE_BACKDROP, tint: 0.06 }}
        hint="Клик открывает панель, перетаскивание ставит постройку или значок проекта в любое место картины. Колесо мыши или щипок — масштаб, перетаскивание фона — осмотр."
      >
        <CaveAtmosphere quality={quality} />
        <LightShafts rect={CAVE_BACKDROP} />
        {zones.sort((a, b) => a.depth - b.depth).map((zone) => zone.node)}
      </IsoStage>
    </div>
  );
}
