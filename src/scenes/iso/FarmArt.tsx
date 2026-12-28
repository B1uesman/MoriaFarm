import type { FarmKind } from '../../types';

interface ArtProps {
  x: number;
  y: number;
  scale?: number;
  flip?: boolean;
  delay?: number;
}

function Shadow({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#isoShadow)" />;
}

export function Pig({ x, y, scale = 1, flip = false, delay = 0 }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -scale : scale}, ${scale})`} className="iso-animal" style={{ animationDelay: `${delay}s` }}>
      <Shadow x={0} y={4} rx={26} ry={9} />
      <ellipse cx="0" cy="-13" rx="22" ry="13" fill="#b98f86" />
      <ellipse cx="0" cy="-16" rx="18" ry="10" fill="#cfa39a" />
      <circle cx="19" cy="-18" r="9" fill="#c49a91" />
      <ellipse cx="25" cy="-16" rx="5.5" ry="4" fill="#e0b3aa" />
      <circle cx="24.5" cy="-16.5" r="1" fill="#6b4740" />
      <circle cx="26.5" cy="-15" r="1" fill="#6b4740" />
      <path d="M15 -26 l4 -6 l5 5 z" fill="#b98f86" />
      <path d="M8 -25 l3 -6 l4 5 z" fill="#c49a91" />
      <circle cx="20" cy="-21" r="1.1" fill="#3a2420" />
      <path d="M-14 0 v-6 M-6 0 v-6 M6 0 v-6 M14 0 v-6" stroke="#8f6a62" strokeWidth="3" strokeLinecap="round" />
      <path d="M-20 -16 q-6 -4 -2 -9" stroke="#a87d75" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function Goat({ x, y, scale = 1, flip = false, delay = 0 }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -scale : scale}, ${scale})`} className="iso-animal" style={{ animationDelay: `${delay}s` }}>
      <Shadow x={0} y={4} rx={24} ry={8} />
      <ellipse cx="0" cy="-16" rx="20" ry="11" fill="#c9c3b0" />
      <ellipse cx="0" cy="-18" rx="16" ry="8" fill="#ddd8c6" />
      <path d="M-14 0 v-8 M-5 0 v-8 M6 0 v-8 M15 0 v-8" stroke="#9c9684" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="18" cy="-24" r="7.5" fill="#d8d2c0" />
      <path d="M20 -31 q-2 -10 4 -13 q-1 8 3 11" fill="none" stroke="#7d725d" strokeWidth="3" strokeLinecap="round" />
      <path d="M13 -30 q-5 -8 1 -12 q1 7 4 10" fill="none" stroke="#7d725d" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="21" cy="-25" r="1.2" fill="#3a342a" />
      <path d="M18 -17 q-2 6 -5 8" stroke="#b6b09d" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M-18 -20 q-6 -2 -4 -8" stroke="#b6b09d" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function Rabbit({ x, y, scale = 1, flip = false, delay = 0 }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -scale : scale}, ${scale})`} className="iso-animal" style={{ animationDelay: `${delay}s` }}>
      <Shadow x={0} y={3} rx={15} ry={5} />
      <ellipse cx="0" cy="-10" rx="12" ry="8" fill="#b9ab95" />
      <circle cx="9" cy="-17" r="6" fill="#c9bda8" />
      <path d="M7 -22 q-3 -14 2 -15 q3 5 3 14" fill="#c9bda8" stroke="#a3937c" strokeWidth="1.4" />
      <path d="M12 -22 q1 -13 5 -13 q2 6 0 13" fill="#c9bda8" stroke="#a3937c" strokeWidth="1.4" />
      <circle cx="11" cy="-18" r="1" fill="#3a3128" />
      <path d="M-10 -8 q-4 2 -3 6" stroke="#a3937c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="-7" cy="-3" r="3" fill="#d8cfbd" />
    </g>
  );
}

export function Chicken({ x, y, scale = 1, flip = false, delay = 0, brown = false }: ArtProps & { brown?: boolean }) {
  const body = brown ? '#a9784e' : '#d9d3c2';
  const wing = brown ? '#8f623e' : '#c3bcaa';
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -scale : scale}, ${scale})`} className="iso-chicken" style={{ animationDelay: `${delay}s` }}>
      <Shadow x={0} y={2} rx={11} ry={4} />
      <ellipse cx="0" cy="-10" rx="10" ry="7" fill={body} />
      <circle cx="7" cy="-16" r="5" fill={body} />
      <path d="M11 -17 l6 2 l-6 2 z" fill="#d79b3f" />
      <path d="M5 -21 q2 -4 4 0 q2 -4 3 0" fill="#b64b3a" />
      <ellipse cx="-2" cy="-10" rx="5" ry="4" fill={wing} />
      <path d="M-9 -13 l-7 -5 l2 8 z" fill={wing} />
      <path d="M-4 0 v-4 M2 0 v-4" stroke="#8a6a3f" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

export function Crop({ kind, x, y, scale = 1, delay = 0 }: ArtProps & { kind: FarmKind }) {
  const style = { animationDelay: `${delay}s` };
  if (kind === 'potatoes') {
    return (
      <g transform={`translate(${x},${y}) scale(${scale})`} className="iso-crop" style={style}>
        <Shadow x={0} y={1} rx={12} ry={4} />
        <path d="M0 0 q-9 -8 -5 -16 q8 3 5 16" fill="#4f6f3f" />
        <path d="M0 0 q9 -8 6 -17 q-8 4 -6 17" fill="#5c7d49" />
        <path d="M0 0 q-2 -12 2 -19 q4 9 0 19" fill="#6b8f55" />
        <circle cx="-4" cy="-15" r="2.2" fill="#e6dfc7" />
        <circle cx="4" cy="-17" r="2" fill="#efe8d2" />
      </g>
    );
  }
  if (kind === 'beets') {
    return (
      <g transform={`translate(${x},${y}) scale(${scale})`} className="iso-crop" style={style}>
        <Shadow x={0} y={1} rx={11} ry={4} />
        <path d="M0 0 q-8 -9 -5 -18 q7 5 5 18" fill="#3f5a34" />
        <path d="M0 0 q8 -9 5 -18 q-7 5 -5 18" fill="#4d6d3e" />
        <path d="M0 0 q-1 -11 1 -18 q3 8 -1 18" fill="#a5483f" />
        <path d="M-3 -1 q3 3 6 0" stroke="#7e2f2c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (kind === 'carrots') {
    return (
      <g transform={`translate(${x},${y}) scale(${scale})`} className="iso-crop" style={style}>
        <Shadow x={0} y={1} rx={11} ry={4} />
        {[-5, -1, 3, 6].map((offset, index) => (
          <path
            key={index}
            d={`M${offset} 0 q${-3 + index} -10 ${1 - index} -18`}
            stroke={index % 2 ? '#6f8f52' : '#5d7d45'}
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
        ))}
        <circle cx="0" cy="-1" r="3.2" fill="#c8752f" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} className="iso-crop" style={style}>
      <Shadow x={0} y={1} rx={9} ry={3.5} />
      <path d="M-1 0 v-9" stroke="#d8cdb0" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M-11 -9 a10 7 0 0 1 20 0 z" fill="#8a6748" stroke="#a9855c" strokeWidth="1.4" />
      <circle cx="-3" cy="-11" r="1.6" fill="#7fe6d6" className="iso-glow-dot" />
    </g>
  );
}

export function HayBale({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <Shadow x={0} y={2} rx={16} ry={5} />
      <ellipse cx="0" cy="-8" rx="15" ry="9" fill="#a8864e" />
      <ellipse cx="0" cy="-10" rx="12" ry="7" fill="#c2a05f" />
      <path d="M-10 -10 h20 M-9 -6 h18" stroke="#8f703f" strokeWidth="1.5" opacity="0.6" />
    </g>
  );
}

export function Barn({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <ellipse cx="0" cy="8" rx="150" ry="52" fill="url(#isoShadow)" />

      {/* каменный цоколь */}
      <path d="M-136 0 L0 64 L136 0 L136 16 L0 82 L-136 16 Z" fill="#2e251e" stroke="#4a3b2d" strokeWidth="2.5" />
      <path d="M-120 10 L0 66 L120 10 L120 22 L0 80 L-120 22 Z" fill="#241d17" opacity="0.9" />

      {/* левая стена */}
      <path d="M-128 0 L0 62 L0 -28 L-128 -88 Z" fill="url(#isoWood)" stroke="#3a2b1d" strokeWidth="3" />
      {[-70, -52, -34, -16].map((dy, index) => (
        <path key={index} d={`M-128 ${dy} L0 ${dy + 60}`} stroke="#5c432a" strokeWidth="2" opacity="0.5" />
      ))}
      <path d="M-104 -58 V18 M-72 -42 V34 M-40 -26 V50" stroke="#4a3522" strokeWidth="4" opacity="0.55" />

      {/* правая стена */}
      <path d="M0 62 L128 0 L128 -88 L0 -28 Z" fill="url(#isoWoodDark)" stroke="#33261a" strokeWidth="3" />
      {[-70, -52, -34, -16].map((dy, index) => (
        <path key={index} d={`M0 ${dy + 60} L128 ${dy}`} stroke="#4a3522" strokeWidth="2" opacity="0.5" />
      ))}
      {/* дверь */}
      <path d="M38 46 L38 -8 L74 -26 L74 28 Z" fill="#1a120c" stroke="#6b4f30" strokeWidth="3" />
      <path d="M46 40 L46 -4 L66 -14 L66 30 Z" fill="#3a2a1b" />
      <path d="M52 18 L52 -2 M60 14 L60 -6" stroke="#8a6a3f" strokeWidth="2" opacity="0.5" />
      <circle cx="63" cy="6" r="1.8" fill="#c9a227" />
      {/* окно */}
      <path d="M-92 10 L-58 -6 L-58 -36 L-92 -20 Z" fill="#ffd9a0" stroke="#6b4f30" strokeWidth="2.5" opacity="0.9" />
      <path d="M-75 -3 V-28 M-92 -5 L-58 -21" stroke="#5a4028" strokeWidth="2" opacity="0.6" />

      {/* кровля */}
      <path d="M-146 -88 L0 -158 L0 -94 L-146 -24 Z" fill="url(#isoRoof)" stroke="#3a4a35" strokeWidth="3" />
      <path d="M0 -158 L146 -88 L146 -24 L0 -94 Z" fill="url(#isoRoofDark)" stroke="#32412f" strokeWidth="3" />
      <path d="M-146 -88 L0 -158 L146 -88" fill="none" stroke="#6b7a55" strokeWidth="4" opacity="0.7" />
      {[-130, -104, -78, -52, -26].map((dx) => (
        <path key={dx} d={`M${dx} ${-88 + (dx + 146) * 0.48} L${dx} ${-24 + (dx + 146) * 0.48}`} stroke="#3f5139" strokeWidth="2" opacity="0.35" />
      ))}
      <path d="M0 -158 V-94" stroke="#8a7351" strokeWidth="3" opacity="0.5" />

      {/* труба и флюгер */}
      <path d="M78 -120 V-176 H98 V-120" fill="#3a3027" stroke="#4a3b2d" strokeWidth="2.5" />
      <path d="M74 -176 H102" stroke="#5a4736" strokeWidth="4" />
      <path d="M88 -176 V-208 M78 -198 H98" stroke="#c9a227" strokeWidth="2" opacity="0.6" />
      <path d="M96 -204 l14 6 l-14 6 z" fill="#c9a227" opacity="0.75" />
    </g>
  );
}

export function WaterPond({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      {/* Контактная тень пруда на земле. */}
      <ellipse cx="0" cy="10" rx="185" ry="80" fill="url(#isoContact)" opacity="0.7" />
      {/* Береговая кайма: ил/песок вокруг воды. */}
      <path d="M-166 0 Q-166 -54 -76 -80 Q22 -108 118 -72 Q186 -46 180 4 Q174 56 82 80 Q-26 106 -114 74 Q-166 50 -166 0 Z" fill="url(#pondShore)" stroke="#463a26" strokeWidth="3" opacity="0.95" />
      {/* Влажное кольцо у самой воды. */}
      <path d="M-150 0 Q-150 -48 -70 -72 Q20 -98 108 -66 Q170 -42 164 4 Q158 52 74 74 Q-24 98 -104 68 Q-150 46 -150 0 Z" fill="#241d14" stroke="#332a22" strokeWidth="4" />
      {/* Вода с градиентом глубины: центр глубже, края светлее. */}
      <path d="M-132 0 Q-132 -36 -62 -56 Q24 -78 96 -52 Q146 -32 142 2 Q138 40 66 58 Q-18 78 -90 52 Q-132 34 -132 0 Z" fill="url(#pondDepth)" stroke="#2f4a45" strokeWidth="3" />
      {/* Светлая мелководная кромка по периметру воды. */}
      <path d="M-132 0 Q-132 -36 -62 -56 Q24 -78 96 -52 Q146 -32 142 2 Q138 40 66 58 Q-18 78 -90 52 Q-132 34 -132 0 Z" fill="none" stroke="#3f8a7c" strokeWidth="5" opacity="0.35" />
      {/* Блик лучей на воде. */}
      <path d="M-40 -50 Q10 -58 60 -44 Q30 -30 -20 -34 Z" fill="#bfeee2" opacity="0.14" />
      <path d="M-118 -4 Q-118 -28 -56 -44 Q24 -62 84 -40" stroke="#7fe0d2" strokeWidth="3" fill="none" opacity="0.4" />
      <ellipse cx="-20" cy="10" rx="90" ry="28" fill="url(#isoWaterShine)" />
      {[
        [-80, 8, 0],
        [20, 24, 1.6],
        [58, -10, 3.1],
      ].map(([rx, ry, delay], index) => (
        <ellipse key={index} cx={rx} cy={ry} rx="30" ry="9" fill="none" stroke="#7fe0d2" strokeWidth="2" className="water-ripple" style={{ animationDelay: `${delay}s` }} />
      ))}
      {[
        [-96, -44],
        [116, -34],
        [142, 30],
        [-126, 34],
        [-18, -58],
        [70, 52],
      ].map(([rx, ry], index) => (
        <ellipse key={`stone-${index}`} cx={rx} cy={ry} rx={18} ry={9} fill="#2a241d" stroke="#3a3128" strokeWidth="1.5" />
      ))}
      {[
        [-116, 44, -8],
        [128, 10, 7],
        [-92, -52, 3],
      ].map(([rx, ry, rot], index) => (
        <g key={`reed-${index}`} transform={`translate(${rx},${ry}) rotate(${rot})`} className="reed">
          <path d="M0 0 q-3 -28 2 -46" stroke="#5c7c48" strokeWidth="2.5" fill="none" />
          <ellipse cx="2" cy="-48" rx="3" ry="8" fill="#7a8a52" />
        </g>
      ))}
      <ellipse cx="-30" cy="4" rx="120" ry="40" fill="url(#isoGlowTeal)" opacity="0.18" />
    </g>
  );
}

/** Вертикальная скальная глыба для пояса уступов по краю поля. */
export function CaveRockWall({ x, y, scale = 1, flip = false }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -scale : scale}, ${scale})`}>
      <Shadow x={0} y={2} rx={42} ry={13} />
      <path d="M-40 0 L-34 -46 L-40 -78 L-18 -128 L2 -96 L18 -142 L34 -84 L40 -40 L36 0 Z" fill="url(#isoRock)" stroke="#2a221b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-18 -128 L-14 -60 L-20 0" stroke="#332a21" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M18 -142 L14 -70 L20 -6" stroke="#241d16" strokeWidth="2" fill="none" opacity="0.65" />
      <path d="M-34 -46 L-6 -54 M18 -84 L38 -76" stroke="#3a3026" strokeWidth="1.6" opacity="0.5" />
      <ellipse cx="-2" cy="-132" rx="14" ry="5" fill="#3d4a2c" opacity="0.3" />
    </g>
  );
}

/** Свисающая сталактитовая глыба: конус от точки крепления + тень на земле. */
export function Stalactite({ x, y, scale = 1, length = 150 }: ArtProps & { length?: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <ellipse cx="0" cy={length + 60} rx={26 * scale} ry={9 * scale} fill="url(#isoShadow)" opacity="0.5" />
      <g transform={`scale(${scale})`}>
        <path d={`M-22 0 L-14 ${length * 0.42} L-4 ${length * 0.8} L0 ${length} L6 ${length * 0.72} L14 ${length * 0.36} L22 0 Z`} fill="url(#isoRock)" stroke="#2a221b" strokeWidth="2" strokeLinejoin="round" />
        <path d={`M-6 ${length * 0.2} L-2 ${length * 0.75}`} stroke="#332a21" strokeWidth="1.6" opacity="0.6" fill="none" />
        <path d={`M10 ${length * 0.15} L5 ${length * 0.55}`} stroke="#241d16" strokeWidth="1.4" opacity="0.5" fill="none" />
      </g>
    </g>
  );
}

export function CaveRock({ x, y, scale = 1, flip = false }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -scale : scale}, ${scale})`}>
      <Shadow x={0} y={2} rx={34} ry={11} />
      <path d="M-34 0 Q-28 -54 -8 -86 Q6 -104 16 -70 Q30 -34 34 0 Z" fill="#1b1713" stroke="#2f261f" strokeWidth="2.5" />
      <path d="M-8 -86 Q-2 -50 4 -8" stroke="#3a2f26" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M16 -70 Q22 -38 24 -8" stroke="#241d17" strokeWidth="2" fill="none" opacity="0.6" />
    </g>
  );
}

export function MushroomCluster({ x, y, scale = 1, delay = 0 }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <Shadow x={0} y={1} rx={16} ry={5} />
      {[-10, 0, 10].map((dx, index) => (
        <g key={index} transform={`translate(${dx},${index === 1 ? -4 : 0})`}>
          <path d="M0 0 v-13" stroke="#cfc2a6" strokeWidth="3" />
          <path d="M-10 -13 a10 8 0 0 1 20 0 z" fill="#8a6748" stroke="#b08a5f" strokeWidth="1.4" />
          <circle cx="-2" cy="-15" r="1.3" fill="#e0c98f" className="iso-glow-dot" style={{ animationDelay: `${delay + index * 0.4}s` }} />
        </g>
      ))}
    </g>
  );
}

export function Crystal({ x, y, scale = 1, delay = 0 }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <Shadow x={0} y={1} rx={14} ry={5} />
      <circle cx="0" cy="-16" r="26" fill="url(#isoGlowTeal)" opacity="0.5" />
      <path d="M0 0 l-7 -28 l7 -14 l7 14 z" fill="#2f7f78" opacity="0.85" />
      <path d="M0 0 l-7 -28 l7 -14 l7 14 z" fill="url(#isoGlowTeal)" opacity="0.45" />
      <path d="M-3 -6 l-3 -20 l3 -8" stroke="#bdf6ec" strokeWidth="1.5" opacity="0.7" fill="none" />
      <circle cx="0" cy="-30" r="18" fill="url(#isoGlowTeal)" className="iso-glow-dot" style={{ animationDelay: `${delay}s` }} />
    </g>
  );
}

export function Brazier({ x, y, scale = 1, delay = 0 }: ArtProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <Shadow x={0} y={1} rx={16} ry={5} />
      <path d="M-10 0 L-6 -22 H6 L10 0 Z" fill="#2e251e" stroke="#4a3b2d" strokeWidth="2" />
      <ellipse cx="0" cy="-22" rx="12" ry="5" fill="#3a3027" stroke="#6b5433" strokeWidth="2" />
      <circle cx="0" cy="-34" r="30" fill="url(#isoGlowAmber)" className="lamp-glow" style={{ animationDelay: `${delay}s` }} />
      <path d="M-6 -24 q3 -14 6 -18 q3 6 6 18 z" fill="#e0a35a" opacity="0.9" />
      <circle cx="0" cy="-30" r="4" fill="#ffe6b8" />
    </g>
  );
}
