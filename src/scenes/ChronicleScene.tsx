import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useGameStore, type ActionResult } from '../store';
import {
  JOURNAL_LABEL,
  MONTHS,
  SEASON_FLAVOR,
  SEASON_ICON,
  SPECIAL_NAMES,
  abs,
  clampProgress,
  daysWord,
  durinInfo,
  eatersWord,
  formatDate,
  formatFull,
  fromAbs,
  groupLabel,
  isLeap,
  monthGroup,
  moonName,
  moonPhase,
  portionsWord,
  seasonOf,
} from '../lib/shire';
import type { GameData, JournalEntry, JournalType, ShireDate } from '../types';

type EntryFilter = 'all' | JournalType;

interface JournalFilters {
  year: string;
  month: string;
  filter: EntryFilter;
  sort: 'asc' | 'desc';
  group: boolean;
  page: number;
  size: number;
}

const DEFAULT_FILTERS: JournalFilters = {
  year: 'all',
  month: 'all',
  filter: 'all',
  sort: 'desc',
  group: true,
  page: 1,
  size: 20,
};

/** Рунный орнамент в подвале летописи (перенос из автономного HTML). */
const RUNES = [
  'M8 3v18M8 9l7-5M8 15l7-5',
  'M28 3v18M28 3l7 5-7 5',
  'M46 21L52 3l6 18M49 14h6',
  'M70 3v18M70 5l7 5-7 5',
  'M92 3v18M92 12l8-9M92 12l8 9',
  'M112 3v18M120 3v18M112 9l8 6',
  'M136 3l8 9-8 9M140 12h6',
  'M160 3v18M160 6l7 4-7 4',
  'M182 3v18M176 8l12 8M188 8l-12 8',
  'M204 3v18M204 3l7 4-7 4M204 11l7 4-7 4',
];

/** Иконки интерфейса летописи. */
function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    leaf: 'M6 18C6 9 12 5 20 4c-1 8-5 14-14 14zM6 18c3-5 7-8 11-10',
    flame: 'M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2.5-5C10.5 8.5 11.5 6 12 3z',
    anvil: 'M3 5h18v3h-7c.2 2.2 1.6 3.6 4 4.4V15H6v-2.6c2.4-.8 3.8-2.2 4-4.4H3V5zM8 17h8l1 3H7l1-3z',
    star: 'M12 2l2.6 6.9 7.4.3-5.8 4.6 2 7.2-6.2-4.1-6.2 4.1 2-7.2L2 9.2l7.4-.3z',
    calendar: 'M3 5h18v16H3zM3 9h18M8 3v4M16 3v4',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
    book: 'M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2zM12 6v14',
    search: 'M21 21l-4.3-4.3M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14',
    plus: 'M12 5v14M5 12h14',
    chevl: 'M15 6l-6 6 6 6',
    chevr: 'M9 6l6 6-6 6',
    x: 'M6 6l12 12M18 6L6 18',
    download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
    upload: 'M12 15V3M7 8l5-5 5 5M5 21h14',
    star2: 'M12 2l2.6 6.9 7.4.3-5.8 4.6 2 7.2-6.2-4.1-6.2 4.1 2-7.2L2 9.2l7.4-.3z',
  };
  const fill = name === 'star' || name === 'star2';
  return (
    <svg className={`ic${fill ? ' fill' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name] ?? ''} fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Луна: SVG-диск с фазой (перенос из автономного HTML). */
function Moon({ phase }: { phase: number }) {
  const r = 9;
  const c = Math.cos(phase * 2 * Math.PI);
  const rx = Math.max(0.5, Math.abs(c) * r).toFixed(2);
  const waning = phase < 0.5;
  let inner = '';
  if (phase >= 0.02 && phase <= 0.98) {
    if (Math.abs(phase - 0.5) < 0.02) {
      inner = '<circle cx="12" cy="12" r="9" fill="#dfe8f4"/>';
    } else {
      const sweep = waning ? (c > 0 ? 0 : 1) : c > 0 ? 1 : 0;
      const arc = waning ? 'M12 3A9 9 0 0 1 12 21' : 'M12 3A9 9 0 0 0 12 21';
      inner = `<path d="${arc}A${rx} 9 0 0 ${sweep} 12 3Z" fill="#dfe8f4"/>`;
    }
  }
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="#232c3d" stroke="#4a5871" />
      {inner ? <g dangerouslySetInnerHTML={{ __html: inner }} /> : null}
    </svg>
  );
}

/** Семь звёзд Дурина (перенос из автономного HTML). */
function DurinStars() {
  const star = (x: number, y: number, r: number) =>
    `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28} ${x + r} ${y} ${x + r * 0.28} ${y + r * 0.28} ${x} ${y + r} ${x - r * 0.28} ${y + r * 0.28} ${x - r} ${y} ${x - r * 0.28} ${y - r * 0.28}Z`;
  let path = '';
  for (let i = 0; i < 7; i += 1) {
    path += `<path d="${star(10 + i * 20, 17 - Math.sin((i / 6) * Math.PI) * 10, i === 3 ? 4.4 : 3.2)}" fill="currentColor"/>`;
  }
  return (
    <svg className="durin-stars" viewBox="0 0 140 26" aria-hidden="true">
      <g dangerouslySetInnerHTML={{ __html: path }} />
    </svg>
  );
}

/** Искры на фоне летописи (перенос из автономного HTML, canvas). */
function Embers() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const spawn = (initial: boolean) => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : h + 10,
      v: 8 + Math.random() * 20,
      r: 0.6 + Math.random() * 1.8,
      wa: 6 + Math.random() * 14,
      wf: 0.3 + Math.random() * 0.7,
      ff: 1 + Math.random() * 2,
      ph: Math.random() * 6.28,
      a: 0.08 + Math.random() * 0.28,
      col: Math.random() < 0.6 ? '#e6b354' : '#ff8a4a',
    });
    const parts = Array.from({ length: window.innerWidth < 720 ? 18 : 34 }, () => spawn(true));
    let last = performance.now();
    let raf = 0;
    const loop = (t: number) => {
      raf = window.requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y -= p.v * dt;
        p.x += Math.sin((t / 1000) * p.wf + p.ph) * p.wa * dt;
        if (p.y < -12) Object.assign(p, spawn(false));
        ctx.globalAlpha = Math.max(0, p.a * (0.6 + 0.4 * Math.sin((t / 1000) * p.ff + p.ph)));
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const onVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        last = performance.now();
        raf = window.requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return <canvas id="embers" ref={ref} aria-hidden="true" />;
}

function ShireDateFields({
  prefix,
  value,
  onChange,
}: {
  prefix: string;
  value: ShireDate;
  onChange: (next: ShireDate) => void;
}) {
  const year = value.y;
  const monthKey = value.s ? (value.s[0] === 'y' ? 'yule' : 'lithe') : String(value.m ?? 0);
  const dayOptions = useMemo(() => {
    if (monthKey === 'lithe') {
      const list: Array<[string, string]> = [
        ['lithe1', '1 Литие'],
        ['mid', 'День середины года'],
      ];
      if (isLeap(year)) list.push(['over', 'Перелитие']);
      list.push(['lithe2', '2 Литие']);
      return list;
    }
    if (monthKey === 'yule') {
      return [
        ['yule2', '2 Йоля — начало года'],
        ['yule1', '1 Йоля — конец года'],
      ] as Array<[string, string]>;
    }
    return Array.from({ length: 30 }, (_, i) => [String(i + 1), String(i + 1)] as [string, string]);
  }, [monthKey, year]);

  const setYear = (next: number) => {
    const y = Math.min(9999, Math.max(1, Math.round(next) || 1));
    onChange({ ...value, y });
  };
  const setMonth = (key: string) => {
    if (key === 'yule') onChange({ y: year, s: 'yule2' });
    else if (key === 'lithe') onChange({ y: year, s: 'lithe1' });
    else onChange({ y: year, m: Number(key), d: value.d ?? 1 });
  };
  const setDay = (key: string) => {
    if (monthKey === 'yule' || monthKey === 'lithe') onChange({ y: year, s: key });
    else onChange({ y: year, m: Number(monthKey), d: Number(key) });
  };

  return (
    <div className="dp">
      <input
        type="number"
        id={`${prefix}-y`}
        className="dp-y"
        min={1}
        max={9999}
        value={year}
        onChange={(event) => setYear(Number(event.target.value))}
      />
      <select
        className="dp-m"
        value={monthKey}
        onChange={(event) => setMonth(event.target.value)}
      >
        {MONTHS.map((m, i) => (
          <option key={m} value={i}>
            {m}
          </option>
        ))}
        <option value="lithe">Дни Литие</option>
        <option value="yule">Дни Йоля</option>
      </select>
      <select className="dp-d" value={value.s ?? String(value.d ?? 1)} onChange={(event) => setDay(event.target.value)}>
        {dayOptions.map(([val, label]) => (
          <option key={val} value={val}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Основной экран летописи. */
export function ChronicleScene() {
  const data = useGameStore((s) => s.data);
  const advanceDays = useGameStore((s) => s.advanceDays);
  const gotoDate = useGameStore((s) => s.gotoDate);
  const manualFood = useGameStore((s) => s.manualFood);
  const showToast = useGameStore((s) => s.showToast);
  const addEntry = useGameStore((s) => s.addEntry);
  const updateEntry = useGameStore((s) => s.updateEntry);
  const removeEntry = useGameStore((s) => s.removeEntry);
  const setEntryProgress = useGameStore((s) => s.setEntryProgress);
  const changeEntryProgress = useGameStore((s) => s.changeEntryProgress);
  const buildPlanStep = useGameStore((s) => s.buildPlanStep);
  const bulkEntryProgress = useGameStore((s) => s.bulkEntryProgress);
  const bulkRemoveEntries = useGameStore((s) => s.bulkRemoveEntries);

  const { calendar, provisions, entries } = data;
  const current = calendar.current;
  const startAbs = abs(calendar.start);

  const [viewY, setViewY] = useState(fromAbs(current).y);
  const [viewM, setViewM] = useState(fromAbs(current).m ?? 0);
  const [selectedAbs, setSelectedAbs] = useState(current);
  const [filters, setFilters] = useState<JournalFilters>(DEFAULT_FILTERS);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editorOpen, setEditorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [markScale, setMarkScale] = useState(125);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [cellSize, setCellSize] = useState(52);

  // Размер клетки календаря и масштаб меток, как в автономном HTML.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || typeof ResizeObserver === 'undefined') return;
    const update = () => setCellSize(Math.max(30, (grid.clientWidth - 30) / 6));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  // Держим вид и выбор в такт с текущим днём.
  useEffect(() => {
    const d = fromAbs(current);
    setViewY(d.y);
    setViewM(d.m ?? 0);
    setSelectedAbs(current);
  }, [current]);

  // Особые дни вокруг месяца: Йоль в начале/конце года, Литие в середине.
  const specialChips = useMemo(() => {
    if (viewM === 0) return [['yule2', '2 Йоля — новый год']] as Array<[string, string]>;
    if (viewM === 6) return litheChips(viewY);
    return [];
  }, [viewM, viewY]);
  const specialChipsAfter = useMemo(() => {
    if (viewM === 5) return litheChips(viewY);
    if (viewM === 11) return [['yule1', '1 Йоля — канун года']] as Array<[string, string]>;
    return [];
  }, [viewM, viewY]);

  const byDate = useMemo(() => {
    const map = new Map<number, JournalEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.dateAbs);
      if (list) list.push(entry);
      else map.set(entry.dateAbs, [entry]);
    }
    return map;
  }, [entries]);

  const durin = durinInfo(current, calendar.durin);
  const date = fromAbs(current);
  const season = seasonOf(date);

  const openEditor = (entry: JournalEntry | null, presetDate = selectedAbs) => {
    setEditing(entry);
    setEditorOpen(true);
    if (!entry) setSelectedAbs(presetDate);
  };

  const saveEntry = (input: {
    title: string;
    text: string;
    type: JournalType;
    date: ShireDate;
    progress: number;
    costPerStep: number;
  }) => {
    const dateAbs = abs(input.date);
    if (editing) {
      updateEntry(editing.id, {
        title: input.title,
        text: input.text,
        type: input.type,
        dateAbs,
        progress: input.progress,
        costPerStep: input.costPerStep,
      });
      showToast('Запись обновлена', 'success');
    } else {
      addEntry({
        title: input.title,
        text: input.text,
        type: input.type,
        dateAbs,
        progress: input.progress,
        costPerStep: input.costPerStep,
      });
      showToast('Запись добавлена в летопись', 'success');
    }
    setEditorOpen(false);
    setEditing(null);
  };

  const specialChip = (key: string, label: string) => {
    const a = abs({ y: viewY, s: key });
    const list = byDate.get(a) ?? [];
    const classes = [a === current ? 'today' : '', a === selectedAbs ? 'selected' : '']
      .filter(Boolean)
      .join(' ');
    return (
      <button
        key={key}
        type="button"
        className={`spchip ${classes}`}
        onClick={() => setSelectedAbs(a)}
      >
        ✶ {label}
        <span className="mdots">{marks(list)}</span>
      </button>
    );
  };

  return (
    <div className="chronicle-scene">
      <Embers />
      <div className="chronicle-head">
        <h2 className="chronicle-title">{calendar.name}</h2>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setSettingsOpen(true)}>
          Настройки похода
        </button>
      </div>

      <ChronicleHero
        current={current}
        startAbs={startAbs}
        calendar={calendar}
        provisions={provisions}
        durinSince={durin.since}
        durinNext={durin.nextIn}
        season={season}
        onAdvance={(n) => {
          const result = advanceDays(n);
          if (result.message) showToast(result.message, result.tone ?? (result.ok ? 'info' : 'warn'));
        }}
        onFood={(n) => manualFood(n)}
      />

      <div className="board-row">
        <article
          className="card month-card"
          style={{ '--cell': `${cellSize}px`, '--mscale': markScale / 100 } as CSSProperties}
        >
          <div className="month-head">
            <button
              type="button"
              className="icon-btn"
              aria-label="Предыдущий месяц"
              onClick={() => {
                let m = viewM - 1;
                let y = viewY;
                if (m < 0) {
                  m = 11;
                  y = Math.max(1, y - 1);
                }
                setViewM(m);
                setViewY(y);
              }}
            >
              <Icon name="chevl" />
            </button>
            <div className="m-title">{`${MONTHS[viewM]} · ${viewY} Л.Ш.`}</div>
            <button
              type="button"
              className="icon-btn"
              aria-label="Следующий месяц"
              onClick={() => {
                let m = viewM + 1;
                let y = viewY;
                if (m > 11) {
                  m = 0;
                  y += 1;
                }
                setViewM(m);
                setViewY(y);
              }}
            >
              <Icon name="chevr" />
            </button>
          </div>
          <div className="month-today">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => {
                const d = fromAbs(current);
                setViewY(d.y);
                setViewM(d.m ?? 0);
                setSelectedAbs(current);
              }}
            >
              К текущему дню
            </button>
          </div>
          <div className="sprow">{specialChips.map(([key, label]) => specialChip(key, label))}</div>
          <div className="mgrid" ref={gridRef}>
            {Array.from({ length: 30 }, (_, i) => {
              const day = i + 1;
              const a = abs({ y: viewY, m: viewM, d: day });
              const list = byDate.get(a) ?? [];
              const isDurin = viewM === calendar.durin.m && day === calendar.durin.d;
              const classes = [
                a < current ? 'past' : '',
                a === current ? 'today' : '',
                a === selectedAbs ? 'selected' : '',
                list.some((e) => e.type === 'plan' && e.progress >= 100) ? 'project-done' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={day}
                  type="button"
                  className={`mcell ${classes}`}
                  title={formatFull(a)}
                  onClick={() => setSelectedAbs(a)}
                >
                  <span className="mnum">{day}</span>
                  {isDurin ? <span className="durin-star"><Icon name="star" /></span> : null}
                  <span className="mdots">{marks(list)}</span>
                </button>
              );
            })}
          </div>
          <div className="sprow">{specialChipsAfter.map(([key, label]) => specialChip(key, label))}</div>
          <div className="month-legend">
            <span><span className="mdot plan" />план</span>
            <span><span className="mdot done">✓</span>готово</span>
            <span><span className="mdot event" />событие</span>
            <span><span className="mdot note" />заметка</span>
            <span><Icon name="star" />День Дурина</span>
            <label className="mark-scale">
              Метки
              <input
                type="range"
                min={80}
                max={220}
                step={5}
                value={markScale}
                aria-label="Масштаб меток"
                onChange={(event) => setMarkScale(Number(event.target.value))}
              />
              <span className="mark-scale-val">{`${markScale}%`}</span>
            </label>
          </div>
        </article>

        <article className="card day-card">
          <div className="sec-head"><Icon name="calendar" />Выбранный день</div>
          <div className="day-title">{formatDate(fromAbs(selectedAbs))}</div>
          <div className="day-sub">{`${fromAbs(selectedAbs).y} Л.Ш. · ${fromAbs(selectedAbs).y + 1600} Т.Э. · ${seasonOf(fromAbs(selectedAbs))} · день похода ${selectedAbs - startAbs + 1}`}</div>
          <div className="day-tags">
            {selectedAbs === current ? (
              <span className="chip now"><Icon name="flame" />Текущий день</span>
            ) : null}
            {durinInfo(selectedAbs, calendar.durin).since === 1 ? (
              <span className="chip durin"><Icon name="star" />День Дурина</span>
            ) : null}
          </div>
          <div className="day-list">
            {(byDate.get(selectedAbs) ?? [])
              .slice()
              .sort((a, b) => a.created - b.created)
              .map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`mini-entry${entry.done ? ' done' : ''}`}
                  onClick={() => openEditor(entry)}
                >
                  <span className={`dot ${entry.done ? 'done' : entry.type}`}>{entry.done ? '✓' : ''}</span>
                  <span>{entry.title}</span>
                  {entry.type === 'plan' ? <span className="mini-prog">{entry.progress}%</span> : null}
                  <Icon name="chevr" />
                </button>
              ))}
            {(byDate.get(selectedAbs) ?? []).length === 0 ? (
              <div className="day-empty">В этот день летопись молчит.</div>
            ) : null}
          </div>
          <div className="day-actions">
            <button type="button" className="btn btn-primary btn-small" onClick={() => openEditor(null)}>
              <Icon name="plus" /> Запись на этот день
            </button>
            {selectedAbs !== current ? (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => gotoDate(selectedAbs)}>
                Сделать текущим
              </button>
            ) : null}
          </div>
        </article>

        <article className="card up-card">
          <div className="sec-head"><Icon name="clock" />Впереди</div>
          <Upcoming
            entries={entries}
            current={current}
            onProgress={changeEntryProgress}
            onFinish={(id) => setEntryProgress(id, 100)}
            onOpen={(entry) => openEditor(entry)}
            onOpenPlans={() => {
              setFilters({ ...filters, filter: 'plan', page: 1 });
              document.getElementById('journal-card')?.scrollIntoView({ behavior: 'smooth' });
            }}
          />
        </article>
      </div>

      <JournalCard
        entries={entries}
        current={current}
        filters={filters}
        setFilters={setFilters}
        search={search}
        setSearch={setSearch}
        selected={selected}
        setSelected={setSelected}
        onNew={() => openEditor(null)}
        onOpen={(entry) => openEditor(entry)}
        onDelete={(id) => {
          const result = removeEntry(id);
          showToast(result.message, result.tone ?? 'info');
        }}
        onProgress={changeEntryProgress}
        onFinish={(id) => setEntryProgress(id, 100)}
        onBuild={buildPlanStep}
        onBulkProgress={bulkEntryProgress}
        onBulkRemove={bulkRemoveEntries}
      />

      {editorOpen ? (
        <EntryEditor
          entry={editing}
          presetDate={fromAbs(selectedAbs)}
          onClose={() => {
            setEditorOpen(false);
            setEditing(null);
          }}
          onSave={saveEntry}
          onDelete={
            editing
              ? () => {
                  const result = removeEntry(editing.id);
                  showToast(result.message, result.tone ?? 'info');
                  setEditorOpen(false);
                  setEditing(null);
                }
              : undefined
          }
        />
      ) : null}

      {settingsOpen ? <CampaignSettings onClose={() => setSettingsOpen(false)} /> : null}

      <footer className="chronicle-footer">
        <svg className="runes" viewBox="0 0 220 24" aria-hidden="true">
          {RUNES.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
        Главный носитель данных — этот HTML-файл. Стрелка вниз сохраняет программу вместе с кампанией.{' '}
        <button
          type="button"
          onClick={() => downloadMarkdown(entries, calendar.name, current, startAbs)}
        >
          Летопись в Markdown
        </button>
      </footer>
    </div>
  );
}

function marks(list: JournalEntry[]): ReactNode {
  if (!list.length) return null;
  const plans = list.filter((e) => e.type === 'plan');
  return (
    <>
      {plans.some((e) => e.progress < 100) ? <span className="mdot plan" /> : null}
      {plans.some((e) => e.progress >= 100) ? <span className="mdot done">✓</span> : null}
      {list.some((e) => e.type === 'event') ? <span className="mdot event" /> : null}
      {list.some((e) => e.type === 'note') ? <span className="mdot note" /> : null}
    </>
  );
}

/** Список особых дней Литие для месяца середины года. */
function litheChips(year: number): Array<[string, string]> {
  const list: Array<[string, string]> = [
    ['lithe1', '1 Литие'],
    ['mid', 'День середины года'],
  ];
  if (isLeap(year)) list.push(['over', 'Перелитие']);
  list.push(['lithe2', '2 Литие']);
  return list;
}

/** Выгрузка летописи в Markdown (перенос expMD из автономного HTML). */
function downloadMarkdown(
  entries: JournalEntry[],
  campaignName: string,
  current: number,
  startAbs: number,
) {
  const lines = [
    '# Летопись похода',
    '',
    `Кампания: ${campaignName}`,
    `Текущий день: ${formatFull(current)} (${fromAbs(current).y + 1600} Т.Э.), день похода ${current - startAbs + 1}.`,
    '',
  ];
  for (const entry of entries.slice().sort((a, b) => a.dateAbs - b.dateAbs || a.created - b.created)) {
    lines.push(`## ${formatFull(entry.dateAbs)} · ${JOURNAL_LABEL[entry.type]}`, '', `### ${entry.title}`, '', entry.text || '', '', '---', '');
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'moria-letopis.md';
  link.click();
  URL.revokeObjectURL(url);
}

function ChronicleHero({
  current,
  startAbs,
  calendar,
  provisions,
  durinSince,
  durinNext,
  season,
  onAdvance,
  onFood,
}: {
  current: number;
  startAbs: number;
  calendar: GameData['calendar'];
  provisions: GameData['provisions'];
  durinSince: number;
  durinNext: number;
  season: string;
  onAdvance: (n: number) => void;
  onFood: (n: number) => void;
}) {
  const [custom, setCustom] = useState(7);
  const date = fromAbs(current);
  const campDay = current - startAbs + 1;
  const party = Math.max(1, provisions.partySize);
  const days = Math.floor(provisions.stock / party);
  const phase = moonPhase(current, startAbs);
  const durinPercent = Math.round((durinSince / (durinNext + durinSince - 1 || 1)) * 100);
  const provClass = provisions.hunger > 0 || days < 4 ? ' danger' : days <= 7 ? ' warn' : '';

  return (
    <section className="hero">
      <article className="card shire-card">
        <div className="card-label"><Icon name="leaf" />Летоисчисление Шира</div>
        <div className="big-date">
          <span className="big">{date.s ? '✶' : date.d}</span>
          <span className="shire-month">{formatDate(date)}</span>
        </div>
        <div className="big-sub">{`${date.y} г. по Летоисчислению Шира · ${date.y + 1600} Т.Э.`}</div>
        <div className="card-foot">
          <span className="chip season"><Icon name={SEASON_ICON[season] ?? 'leaf'} />{season}</span>
          <span className="flavor">{SEASON_FLAVOR[season]}</span>
        </div>
      </article>

      <article className="card console-card">
        <div className="card-label"><Icon name="flame" />Счётчик похода</div>
        <span className="big">{campDay}</span>
        <div className="sub">{`день похода · отсчёт от: ${formatFull(startAbs)}`}</div>
        <div className="adv-grid">
          <button type="button" className="btn" onClick={() => onAdvance(-1)}>-1 день</button>
          <button type="button" className="btn" onClick={() => onAdvance(1)}>+1 день</button>
          <button type="button" className="btn" onClick={() => onAdvance(7)}>+7 дней</button>
          <button type="button" className="btn" onClick={() => onAdvance(30)}>+30</button>
        </div>
        <div className="adv-custom">
          <input
            type="number"
            min={-3650}
            max={3650}
            value={custom}
            aria-label="Дни: плюс вперёд, минус назад"
            onChange={(event) => setCustom(Number(event.target.value))}
          />
          <button type="button" className="btn btn-primary" onClick={() => onAdvance(custom || 0)}>
            Промотать
          </button>
        </div>
        <div className="adv-note">Минус отматывает назад и возвращает только реально съеденное.</div>

        <div className="prov" style={{ display: provisions.enabled ? undefined : 'none' }}>
          <div className="prov-head">
            <span className="lbl"><Icon name="flame" />Провизия отряда</span>
            <span className="prov-acts">
              <button type="button" className="mini-btn" onClick={() => onFood(-1)}>-1 день</button>
              <button type="button" className="mini-btn" onClick={() => onFood(1)}>+1 день</button>
              <button type="button" className="mini-btn" onClick={() => onFood(7)}>+7 дней</button>
            </span>
          </div>
          <div className={`prov-stock${provClass}`}>
            {provisions.hunger > 0
              ? `Запас ${provisions.stock} ${portionsWord(provisions.stock)} · нехватка ${provisions.hunger} ${portionsWord(provisions.hunger)}`
              : `${provisions.stock} ${portionsWord(provisions.stock)} · на ${days} ${daysWord(days)}`}
          </div>
          <div className="prov-sub">{`${provisions.partySize} ${eatersWord(provisions.partySize)} · расход ${provisions.partySize} ${portionsWord(provisions.partySize)} в день`}</div>
          <div className="prov-meter">
            <span
              className={`prov-fill${provClass}`}
              style={{ width: `${Math.min(100, Math.max(0, (provisions.stock / (party * 30)) * 100))}%` }}
            />
          </div>
        </div>
      </article>

      <article className={`card durin-card${durinSince === 1 ? ' celebrate' : ''}`}>
        <svg className="durin-wm" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2v20M12 12l9-10M12 12l9 10M12 12l-9-10M12 12l-9 10"
            stroke="currentColor"
            strokeWidth="1.2"
            fill="none"
          />
        </svg>
        <DurinStars />
        <div className="card-label"><Icon name="anvil" />Счёт Дурина</div>
        <span className="big">{durinSince}</span>
        <div className="big-sub">{`${daysWord(durinSince)} от Дня Дурина`}</div>
        <div className="sub">
          {durinSince === 1 ? 'Гномий год начался сегодня' : `До нового Дня Дурина: ${durinNext} ${daysWord(durinNext)}`}
        </div>
        <div className="durin-progress">
          <span style={{ width: `${Math.min(100, Math.max(0, durinPercent))}%` }} />
        </div>
        <div className="durin-badge">День Дурина! Солнце и последняя луна осени взошли вместе.</div>
        <div className="card-foot">
          <span className="moon-row" title="Условный лунный цикл: 29,5 дня от начала похода">
            <Moon phase={phase} />
            <span>{moonName(phase)}</span>
          </span>
        </div>
      </article>
    </section>
  );
}

function Upcoming({
  entries,
  current,
  onProgress,
  onFinish,
  onOpen,
  onOpenPlans,
}: {
  entries: JournalEntry[];
  current: number;
  onProgress: (id: string, delta: number) => void;
  onFinish: (id: string) => void;
  onOpen: (entry: JournalEntry) => void;
  onOpenPlans: () => void;
}) {
  const plans = entries.filter((e) => e.type === 'plan').sort((a, b) => a.dateAbs - b.dateAbs);
  const active = plans.filter((e) => e.progress < 100);
  const overdue = active.filter((e) => e.dateAbs < current);
  const ahead = active.filter((e) => e.dateAbs >= current);
  const finished = plans.filter((e) => e.progress >= 100).sort((a, b) => b.dateAbs - a.dateAbs);

  const item = (entry: JournalEntry) => {
    const diff = entry.dateAbs - current;
    const cls = entry.progress >= 100 ? 'done' : diff === 0 ? 'today' : diff < 0 ? 'overdue' : '';
    const label =
      entry.progress >= 100
        ? 'готово'
        : diff === 0
          ? 'сегодня'
          : diff > 0
            ? `через ${diff} ${daysWord(diff)}`
            : `−${-diff} ${daysWord(-diff)}`;
    return (
      <div key={entry.id} className={`upitem${entry.progress >= 100 ? ' done' : ''}`}>
        <span className={`upchip ${cls}`}>{label}</span>
        <button type="button" className="upbody" onClick={() => onOpen(entry)}>
          {entry.title}
          <small>{formatFull(entry.dateAbs)}</small>
          <span className="prog">
            <span className="prog-bar"><span className={`prog-fill${entry.progress >= 100 ? ' done' : ''}`} style={{ width: `${entry.progress}%` }} /></span>
            <span className={`prog-val${entry.progress >= 100 ? ' done' : ''}`}>{entry.progress}%</span>
          </span>
        </button>
        <div className="up-acts">
          <button type="button" className="pbtn" disabled={entry.progress <= 0} onClick={() => onProgress(entry.id, -10)}>-10</button>
          <button type="button" className="pbtn" disabled={entry.progress >= 100} onClick={() => onProgress(entry.id, 10)}>+10</button>
          <button type="button" className="pbtn fin" disabled={entry.progress >= 100} onClick={() => onFinish(entry.id)}>100%</button>
        </div>
      </div>
    );
  };

  return (
    <div className="up-list">
      {overdue.length ? (
        <>
          <div className="upgroup danger">{`Ждёт внимания · ${overdue.length}`}</div>
          {overdue.slice(0, 3).map(item)}
        </>
      ) : null}
      {ahead.length ? (
        <>
          <div className="upgroup">Ближайшие дни</div>
          {ahead.slice(0, 6).map(item)}
        </>
      ) : null}
      {finished.length ? (
        <>
          <div className="upgroup ok">{`Выполненные проекты · ${finished.length}`}</div>
          {finished.slice(0, 3).map(item)}
        </>
      ) : null}
      {!plans.length ? <div className="up-empty">Горизонт чист. Можно копать глубже.</div> : null}
      <button type="button" className="up-more" onClick={onOpenPlans}>Все проекты в летописи →</button>
    </div>
  );
}

function JournalCard({
  entries,
  current,
  filters,
  setFilters,
  search,
  setSearch,
  selected,
  setSelected,
  onNew,
  onOpen,
  onDelete,
  onProgress,
  onFinish,
  onBuild,
  onBulkProgress,
  onBulkRemove,
}: {
  entries: JournalEntry[];
  current: number;
  filters: JournalFilters;
  setFilters: (next: JournalFilters) => void;
  search: string;
  setSearch: (next: string) => void;
  selected: Set<string>;
  setSelected: (next: Set<string>) => void;
  onNew: () => void;
  onOpen: (entry: JournalEntry) => void;
  onDelete: (id: string) => void;
  onProgress: (id: string, delta: number) => void;
  onFinish: (id: string) => void;
  onBuild: (id: string) => ActionResult;
  onBulkProgress: (ids: string[], delta: number, absolute?: boolean) => ActionResult;
  onBulkRemove: (ids: string[]) => ActionResult;
}) {
  const years = useMemo(
    () => [...new Set(entries.map((e) => fromAbs(e.dateAbs).y).concat(fromAbs(current).y))].sort((a, b) => b - a),
    [entries, current],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries
      .filter((entry) => {
        const d = fromAbs(entry.dateAbs);
        if (filters.year !== 'all' && d.y !== Number(filters.year)) return false;
        if (filters.month !== 'all' && monthGroup(d) !== filters.month) return false;
        if (filters.filter !== 'all' && entry.type !== filters.filter) return false;
        if (q && !`${entry.title} ${entry.text}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) =>
        filters.sort === 'desc'
          ? b.dateAbs - a.dateAbs || b.created - a.created
          : a.dateAbs - b.dateAbs || a.created - b.created,
      );
  }, [entries, filters, search]);

  const pages = Math.max(1, Math.ceil(filtered.length / filters.size));
  const page = Math.min(Math.max(1, filters.page), pages);
  const pageItems = filtered.slice((page - 1) * filters.size, page * filters.size);
  const pageIds = pageItems.map((e) => e.id);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of pageItems) {
      const d = fromAbs(entry.dateAbs);
      const key = `${d.y}-${monthGroup(d)}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [pageItems]);

  let lastGroup = '';

  return (
    <article className="card journal-row" id="journal-card">
      <div className="sec-head">
        <Icon name="book" />Летопись
        <span className="count-badge">{filtered.length}</span>
      </div>

      <div className="j-tools">
        <div className="search-wrap">
          <Icon name="search" />
          <input
            type="text"
            value={search}
            placeholder="Поиск по летописи…"
            onChange={(event) => {
              setSearch(event.target.value);
              setFilters({ ...filters, page: 1 });
            }}
          />
        </div>
        <select
          value={filters.filter}
          onChange={(event) => setFilters({ ...filters, filter: event.target.value as EntryFilter, page: 1 })}
        >
          <option value="all">Все типы</option>
          <option value="plan">Проекты</option>
          <option value="event">События</option>
          <option value="note">Заметки</option>
        </select>
        <button
          type="button"
          className="btn"
          onClick={() => setFilters({ ...filters, sort: filters.sort === 'desc' ? 'asc' : 'desc', page: 1 })}
        >
          {filters.sort === 'desc' ? 'Сначала новые' : 'Сначала старые'}
        </button>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <Icon name="plus" /> Запись
        </button>
      </div>

      <div className="j-nav">
        <select value={filters.year} onChange={(event) => setFilters({ ...filters, year: event.target.value, page: 1 })}>
          <option value="all">Все годы</option>
          {years.map((y) => (
            <option key={y} value={y}>{y} Л.Ш.</option>
          ))}
        </select>
        <select value={filters.month} onChange={(event) => setFilters({ ...filters, month: event.target.value, page: 1 })}>
          <option value="all">Все месяцы</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i}>{m}</option>
          ))}
          <option value="lithe">Дни Литие</option>
          <option value="yule">Дни Йоля</option>
        </select>
        <select value={filters.size} onChange={(event) => setFilters({ ...filters, size: Number(event.target.value), page: 1 })}>
          <option value={10}>10 / стр.</option>
          <option value={20}>20 / стр.</option>
          <option value={50}>50 / стр.</option>
          <option value={100}>100 / стр.</option>
        </select>
        <button
          type="button"
          className={`btn${filters.group ? ' btn-primary' : ''}`}
          onClick={() => setFilters({ ...filters, group: !filters.group })}
        >
          Группы
        </button>
      </div>

      {selected.size > 0 ? (
        <div className="bulk-bar on">
          <b>{`${selected.size} выбрано`}</b>
          <button type="button" className="mini-btn" onClick={() => {
            const result = onBulkProgress([...selected], 10);
            window.alert(result.message);
          }}>+10 планам</button>
          <button type="button" className="mini-btn" onClick={() => {
            const result = onBulkProgress([...selected], -10);
            window.alert(result.message);
          }}>-10 планам</button>
          <button type="button" className="mini-btn" onClick={() => {
            const result = onBulkProgress([...selected], 0, true);
            window.alert(result.message);
          }}>100% планам</button>
          <button type="button" className="mini-btn" style={{ color: 'var(--bad)' }} onClick={() => {
            if (window.confirm(`Удалить выбранные записи (${selected.size})?`)) {
              const result = onBulkRemove([...selected]);
              setSelected(new Set());
              window.alert(result.message);
            }
          }}>Удалить</button>
          <button type="button" className="mini-btn" onClick={() => setSelected(new Set())}>Снять</button>
        </div>
      ) : null}

      <div className="j-list">
        {pageItems.length === 0 ? (
          <div className="j-empty">
            <Icon name="book" />
            <p>Летопись пуста. Первый камень ляжете вы.</p>
          </div>
        ) : (
          pageItems.map((entry) => {
            const d = fromAbs(entry.dateAbs);
            const groupKey = `${d.y}-${monthGroup(d)}`;
            const showGroup = filters.group && groupKey !== lastGroup;
            lastGroup = groupKey;
            return (
              <div key={entry.id}>
                {showGroup ? (
                  <div className="jgroup">
                    {`${groupLabel(d)} ${d.y}`}
                    <small>{`${counts.get(groupKey) ?? 0} записей`}</small>
                  </div>
                ) : null}
                <article className={`jitem t-${entry.type}${entry.done ? ' done' : ''}`}>
                  <input
                    type="checkbox"
                    className="jsel"
                    checked={selected.has(entry.id)}
                    onChange={(event) => {
                      const next = new Set(selected);
                      if (event.target.checked) next.add(entry.id);
                      else next.delete(entry.id);
                      setSelected(next);
                    }}
                  />
                  <button type="button" className="jdate" onClick={() => onOpen(entry)}>
                    <span className="jd-n">{d.s ? '✶' : d.d}</span>
                    <span className="jd-m">{d.s ? SPECIAL_NAMES[d.s] : MONTHS[d.m ?? 0]}</span>
                    <span className="jd-y">{d.y}</span>
                  </button>
                  <button type="button" className="jbody" onClick={() => onOpen(entry)}>
                    <span className="jtitlerow">
                      <h4>{entry.title}</h4>
                      <span className={`tchip ${entry.type}`}>{JOURNAL_LABEL[entry.type]}</span>
                      {entry.type === 'plan' ? (
                        entry.progress >= 100 ? (
                          <span className="tchip ok">готово {entry.progress}%</span>
                        ) : (
                          <>
                            <span className="tchip plan">{entry.progress}%</span>
                            {entry.dateAbs < current ? <span className="tchip danger">просрочен</span> : null}
                          </>
                        )
                      ) : null}
                    </span>
                    <p>{entry.text || 'Без подробностей.'}</p>
                  </button>
                  <div className="jacts">
                    {entry.type === 'plan' ? (
                      <>
                        <button type="button" className="pbtn" disabled={entry.progress <= 0} onClick={() => onProgress(entry.id, -10)}>-10</button>
                        <button type="button" className="pbtn" disabled={entry.progress >= 100} onClick={() => onProgress(entry.id, 10)}>+10</button>
                        <button type="button" className="pbtn fin" disabled={entry.progress >= 100} onClick={() => {
                          const result = onBuild(entry.id);
                          window.alert(result.message);
                        }}>шаг</button>
                      </>
                    ) : null}
                    <button type="button" className="icon-btn sm danger" title="Удалить" onClick={() => onDelete(entry.id)}>
                      <Icon name="x" />
                    </button>
                  </div>
                </article>
              </div>
            );
          })
        )}
      </div>

      <div className="j-pager">
        <button type="button" className="btn" disabled={page <= 1} onClick={() => setFilters({ ...filters, page: page - 1 })}>
          Назад
        </button>
        <span className="pg-info">{`стр. ${page} из ${pages}`}</span>
        <button type="button" className="btn" disabled={page >= pages} onClick={() => setFilters({ ...filters, page: page + 1 })}>
          Вперёд
        </button>
      </div>
    </article>
  );
}

function EntryEditor({
  entry,
  presetDate,
  onClose,
  onSave,
  onDelete,
}: {
  entry: JournalEntry | null;
  presetDate: ShireDate;
  onClose: () => void;
  onSave: (input: {
    title: string;
    text: string;
    type: JournalType;
    date: ShireDate;
    progress: number;
    costPerStep: number;
  }) => void;
  onDelete?: () => void;
}) {
  const [type, setType] = useState<JournalType>(entry?.type ?? 'note');
  const [title, setTitle] = useState(entry?.title ?? '');
  const [text, setText] = useState(entry?.text ?? '');
  const [date, setDate] = useState<ShireDate>(entry ? fromAbs(entry.dateAbs) : presetDate);
  const [progress, setProgress] = useState(entry?.progress ?? 0);
  const [cost, setCost] = useState(entry?.costPerStep ?? 25);

  const submit = () => {
    if (!title.trim()) return;
    onSave({
      title,
      text,
      type,
      date,
      progress: type === 'plan' ? clampProgress(progress) : 0,
      costPerStep: cost,
    });
  };

  return (
    <div className="modal-overlay" onPointerDown={onClose} role="presentation">
      <section className="modal stone-frame" role="dialog" aria-label="Запись летописи" onPointerDown={(event) => event.stopPropagation()}>
        <header className="modal-head">
          <div>
            <h2>{entry ? 'Правка записи' : 'Новая запись'}</h2>
            <p className="muted">Тип, дата и подробности</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть"><Icon name="x" /></button>
        </header>
        <div className="modal-body">
          <div className="f-row">
            <span className="f-lbl">Тип записи</span>
            <div className="seg">
              <button type="button" className={type === 'note' ? 'on-note' : ''} onClick={() => setType('note')}>Заметка</button>
              <button type="button" className={type === 'plan' ? 'on-plan' : ''} onClick={() => setType('plan')}>Проект</button>
              <button type="button" className={type === 'event' ? 'on-event' : ''} onClick={() => setType('event')}>Событие</button>
            </div>
          </div>

          <div className="f-row">
            <span className="f-lbl">Дата по Ширу</span>
            <ShireDateFields prefix="f" value={date} onChange={setDate} />
          </div>

          {type === 'plan' ? (
            <div className="f-row">
              <span className="f-lbl">Прогресс проекта</span>
              <div className="prog">
                <button type="button" className="pbtn" onClick={() => setProgress((p) => clampProgress(p - 10))}>-10</button>
                <span className="prog-bar"><span className={`prog-fill${progress >= 100 ? ' done' : ''}`} style={{ width: `${progress}%` }} /></span>
                <span className={`prog-val${progress >= 100 ? ' done' : ''}`}>{progress}%</span>
                <button type="button" className="pbtn" onClick={() => setProgress((p) => clampProgress(p + 10))}>+10</button>
                <button type="button" className="pbtn fin" onClick={() => setProgress(100)}>100%</button>
              </div>
            </div>
          ) : null}

          {type === 'plan' ? (
            <div className="f-row">
              <span className="f-lbl">Сокровищ за шаг</span>
              <input type="number" min={0} max={9999} value={cost} onChange={(event) => setCost(Number(event.target.value))} />
            </div>
          ) : null}

          <div className="f-row">
            <span className="f-lbl">Заголовок</span>
            <input type="text" maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>

          <div className="f-row">
            <span className="f-lbl">Подробности</span>
            <textarea value={text} onChange={(event) => setText(event.target.value)} />
          </div>

          <div className="f-actions">
            <button type="button" className="btn btn-primary" onClick={submit}>{entry ? 'Сохранить' : 'Записать'}</button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Отмена</button>
            {onDelete ? <button type="button" className="btn btn-danger" onClick={onDelete}>Удалить</button> : null}
          </div>
        </div>
      </section>
    </div>
  );
}

/** Модалка «Настройки похода»: кампания, даты, День Дурина, отряд и провизия. */
function CampaignSettings({ onClose }: { onClose: () => void }) {
  const data = useGameStore((s) => s.data);
  const setCalendar = useGameStore((s) => s.setCalendar);
  const setProvisions = useGameStore((s) => s.setProvisions);
  const showToast = useGameStore((s) => s.showToast);

  const { calendar, provisions } = data;
  const [name, setName] = useState(calendar.name);
  const [start, setStart] = useState<ShireDate>(calendar.start);
  const [durinM, setDurinM] = useState(calendar.durin.m);
  const [durD, setDurinD] = useState(calendar.durin.d);
  const [partySize, setPartySize] = useState(provisions.partySize);
  const [stock, setStock] = useState(provisions.stock);
  const [hunger, setHunger] = useState(provisions.hunger);
  const [enabled, setEnabled] = useState(provisions.enabled);

  const save = () => {
    setCalendar({ name, start, durin: { m: durinM, d: durD } });
    setProvisions({ enabled, partySize, stock, hunger });
    showToast('Настройки похода сохранены', 'success');
    onClose();
  };

  return (
    <div className="modal-overlay" onPointerDown={onClose} role="presentation">
      <section className="modal stone-frame modal-wide" role="dialog" aria-label="Настройки похода" onPointerDown={(event) => event.stopPropagation()}>
        <header className="modal-head">
          <div>
            <h2>Настройки похода</h2>
            <p className="muted">Кампания, даты Шира и провизия отряда</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть"><Icon name="x" /></button>
        </header>
        <div className="modal-body">
          <div className="set-group">
            <div className="f-row">
              <span className="f-lbl">Название кампании</span>
              <input type="text" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
            </div>
          </div>

          <div className="set-group">
            <div className="f-row">
              <span className="f-lbl">День начала похода</span>
              <ShireDateFields prefix="s-start" value={start} onChange={setStart} />
            </div>
            <div className="f-row">
              <span className="f-lbl">День Дурина</span>
              <div className="dp">
                <select value={durinM} onChange={(event) => setDurinM(Number(event.target.value))}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i}>{m}</option>
                  ))}
                </select>
                <select value={durD} onChange={(event) => setDurinD(Number(event.target.value))}>
                  {Array.from({ length: 30 }, (_, i) => (
                    <option key={i} value={i + 1}>{i + 1}</option>
                  ))}
                </select>
              </div>
              <p className="set-note">Задайте дату, которую объявил мастер.</p>
            </div>
          </div>

          <div className="set-group">
            <span className="f-lbl">Провизия</span>
            <label className="toggle-row">
              <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
              Счётчик пайков
            </label>
            <div className="set-row">
              <span className="f-lbl">Едоков</span>
              <input type="number" min={1} max={30} value={partySize} onChange={(event) => setPartySize(Number(event.target.value))} />
            </div>
            <div className="set-row">
              <span className="f-lbl">Запас пайков</span>
              <input type="number" min={0} max={99999} value={stock} onChange={(event) => setStock(Number(event.target.value))} />
            </div>
            <div className="set-row">
              <span className="f-lbl">Нехватка, пайков</span>
              <input type="number" min={0} max={99999} value={hunger} onChange={(event) => setHunger(Number(event.target.value))} />
            </div>
            <p className="set-note">Отмотка возвращает только реально потраченные пайки.</p>
          </div>

          <div className="f-actions">
            <button type="button" className="btn btn-primary" onClick={save}>Сохранить</button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Отмена</button>
          </div>
        </div>
      </section>
    </div>
  );
}
