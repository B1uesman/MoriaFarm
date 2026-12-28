export function IsoDefs() {
  return (
    <defs>
      <radialGradient id="isoShadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#050403" stopOpacity="0.55" />
        <stop offset="65%" stopColor="#050403" stopOpacity="0.24" />
        <stop offset="100%" stopColor="#050403" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="isoRock" cx="50%" cy="45%" r="60%">
        <stop offset="0%" stopColor="#2f2921" />
        <stop offset="55%" stopColor="#1c1813" />
        <stop offset="100%" stopColor="#090807" />
      </radialGradient>
      <radialGradient id="isoGlowTeal" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#8ff0e2" stopOpacity="0.6" />
        <stop offset="100%" stopColor="#8ff0e2" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="isoGlowAmber" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffd9a0" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#ffd9a0" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="isoWood" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#4a3421" />
        <stop offset="55%" stopColor="#6b4a2c" />
        <stop offset="100%" stopColor="#3a2818" />
      </linearGradient>
      <linearGradient id="isoWoodDark" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#3a2818" />
        <stop offset="100%" stopColor="#2a1d12" />
      </linearGradient>
      <linearGradient id="isoRoof" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#4a5a42" />
        <stop offset="100%" stopColor="#26331f" />
      </linearGradient>
      <linearGradient id="isoRoofDark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3a4a35" />
        <stop offset="100%" stopColor="#1e2a1b" />
      </linearGradient>
      <linearGradient id="isoStone" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#4a4135" />
        <stop offset="45%" stopColor="#6a5d4b" />
        <stop offset="100%" stopColor="#332c24" />
      </linearGradient>
      <linearGradient id="isoStoneDark" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#3a332a" />
        <stop offset="100%" stopColor="#241f19" />
      </linearGradient>
      <linearGradient id="isoWater" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2a5f5a" />
        <stop offset="100%" stopColor="#0a1f22" />
      </linearGradient>
      <radialGradient id="isoWaterShine" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#6fe0d0" stopOpacity="0.25" />
        <stop offset="100%" stopColor="#6fe0d0" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="isoFog" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#8f8f80" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#8f8f80" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="isoVignette" cx="50%" cy="48%" r="70%">
        <stop offset="58%" stopColor="#000000" stopOpacity="0" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.55" />
      </radialGradient>
      <linearGradient id="isoBeam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe9b8" stopOpacity="0.7" />
        <stop offset="70%" stopColor="#ffe9b8" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#ffe9b8" stopOpacity="0" />
      </linearGradient>

      {/* Мягкое свечение под объектом: не рамка, а тёплое пятно на земле. */}
      <radialGradient id="isoAura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffe1a8" stopOpacity="0.26" />
        <stop offset="55%" stopColor="#ffd08a" stopOpacity="0.10" />
        <stop offset="100%" stopColor="#ffd08a" stopOpacity="0" />
      </radialGradient>

      {/* Контактная тень: держит объект на земле. */}
      <radialGradient id="isoContact" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#04100e" stopOpacity="0.62" />
        <stop offset="60%" stopColor="#04100e" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#04100e" stopOpacity="0" />
      </radialGradient>

      {/* Световой луч из свода пещеры. */}
      <linearGradient id="isoRay" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe3ac" stopOpacity="0.30" />
        <stop offset="55%" stopColor="#ffd89a" stopOpacity="0.10" />
        <stop offset="100%" stopColor="#ffd89a" stopOpacity="0" />
      </linearGradient>

      {/*
        Колонны света: заливка гаснет сверху и снизу, а маска растворяет
        боковые края. Поэтому у луча нет видимого торца — он уходит за кадр.
      */}
      <linearGradient id="isoShaftFall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe8c2" stopOpacity="0" />
        <stop offset="14%" stopColor="#ffe8c2" stopOpacity="0.85" />
        <stop offset="52%" stopColor="#ffe1b0" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#ffd89a" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="isoShaftEdge" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="30%" stopColor="#ffffff" stopOpacity="1" />
        <stop offset="70%" stopColor="#ffffff" stopOpacity="1" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <mask
        id="isoShaftMask"
        maskUnits="objectBoundingBox"
        maskContentUnits="objectBoundingBox"
        x="0"
        y="0"
        width="1"
        height="1"
      >
        <rect x="0" y="0" width="1" height="1" fill="url(#isoShaftEdge)" />
      </mask>

      {/* Холодная подсветка земли при наведении и выборе. */}
      <radialGradient id="isoAuraCool" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#a8f4e6" stopOpacity="0.24" />
        <stop offset="55%" stopColor="#5fd3c4" stopOpacity="0.10" />
        <stop offset="100%" stopColor="#2f9d8e" stopOpacity="0" />
      </radialGradient>

      {/* Туманная полоса у пола. */}
      <linearGradient id="isoFogBand" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9fc7bd" stopOpacity="0" />
        <stop offset="55%" stopColor="#9fc7bd" stopOpacity="0.13" />
        <stop offset="100%" stopColor="#9fc7bd" stopOpacity="0" />
      </linearGradient>

      {/* Затемнение верхнего и нижнего края кадра. */}
      <linearGradient id="isoFrameShade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#020908" stopOpacity="0.85" />
        <stop offset="18%" stopColor="#020908" stopOpacity="0" />
        <stop offset="82%" stopColor="#020908" stopOpacity="0" />
        <stop offset="100%" stopColor="#020908" stopOpacity="0.75" />
      </linearGradient>

      {/* Почва фермы: кромка тропы. */}
      <linearGradient id="farmPath" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#8a7450" />
        <stop offset="100%" stopColor="#5d4a30" />
      </linearGradient>

      {/* Терраса земли: верхняя поверхность, боковые грани, влажность. */}
      <radialGradient id="farmPlateTop" cx="50%" cy="46%" r="58%">
        <stop offset="0%" stopColor="#4a4e34" />
        <stop offset="50%" stopColor="#363b26" />
        <stop offset="80%" stopColor="#272c1b" />
        <stop offset="100%" stopColor="#1a1e14" />
      </radialGradient>
      <radialGradient id="farmMoisture" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#2e3d24" stopOpacity="0.5" />
        <stop offset="60%" stopColor="#263318" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#1e2a12" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="farmCompost" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#4a3d22" stopOpacity="0.42" />
        <stop offset="65%" stopColor="#3a3018" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#2a2410" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="farmCliffLeft" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#242a1a" />
        <stop offset="55%" stopColor="#1a1f13" />
        <stop offset="100%" stopColor="#101408" />
      </linearGradient>
      <linearGradient id="farmCliffRight" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1c2114" />
        <stop offset="55%" stopColor="#141809" />
        <stop offset="100%" stopColor="#0b0e05" />
      </linearGradient>

      {/* Пруд: глубина и береговая кайма. */}
      <radialGradient id="pondDepth" cx="50%" cy="42%" r="60%">
        <stop offset="0%" stopColor="#0e2e2c" />
        <stop offset="55%" stopColor="#164440" />
        <stop offset="100%" stopColor="#1d5a52" />
      </radialGradient>
      <linearGradient id="pondShore" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#5a4a30" />
        <stop offset="100%" stopColor="#332a1c" />
      </linearGradient>

      {/* Силуэт свода пещеры: тёмный сверху/снизу, растворяется к центру. */}
      <linearGradient id="caveVaultTop" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0a0d0a" stopOpacity="0.92" />
        <stop offset="60%" stopColor="#0a0d0a" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#0a0d0a" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="caveVaultBottom" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stopColor="#0a0d0a" stopOpacity="0.85" />
        <stop offset="55%" stopColor="#0a0d0a" stopOpacity="0.4" />
        <stop offset="100%" stopColor="#0a0d0a" stopOpacity="0" />
      </linearGradient>

      {/* Виньетка поля: фокус в центре. */}
      <radialGradient id="farmVignette" cx="50%" cy="50%" r="62%">
        <stop offset="0%" stopColor="#000000" stopOpacity="0" />
        <stop offset="62%" stopColor="#000000" stopOpacity="0.08" />
        <stop offset="85%" stopColor="#000000" stopOpacity="0.24" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
      </radialGradient>

      {/* Заливка иконок: тёплый янтарь и холодная бирюза. */}
      <linearGradient id="iconAmber" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f4d79c" />
        <stop offset="55%" stopColor="#e2b76b" />
        <stop offset="100%" stopColor="#c2913f" />
      </linearGradient>
      <linearGradient id="iconTeal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#b4f4e9" />
        <stop offset="55%" stopColor="#7fdccd" />
        <stop offset="100%" stopColor="#48a99a" />
      </linearGradient>
    </defs>
  );
}
