import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store';
import { campDayOf } from '../data';
import {
  SEASON_ICON,
  daysWord,
  formatDate,
  fromAbs,
  seasonOf,
} from '../lib/shire';
import type { Quality, Screen, SyncStatus } from '../types';
import { NumberField } from './ui';

const SYNC_LABEL: Record<SyncStatus, string> = {
  local: 'локально',
  loading: 'загрузка',
  saving: 'сохранение',
  saved: 'сохранено',
  offline: 'офлайн',
  conflict: 'конфликт',
};

const QUALITY_LABEL: Record<Quality, string> = {
  high: 'Высокое',
  medium: 'Среднее',
  low: 'Низкое',
};

const SCREEN_LABEL: Record<Screen, string> = {
  cave: 'Пещера Трима',
  farm: 'Ферма Трима',
  chronicle: 'Летопись похода',
};

function SyncBadge() {
  const status = useGameStore((s) => s.syncStatus);
  return (
    <span className={`sync-badge sync-${status}`} title="Состояние синхронизации">
      <i />
      <span className="sync-text">{SYNC_LABEL[status]}</span>
    </span>
  );
}

export function TopBar({
  userEmail,
  demo,
  onSignOut,
}: {
  userEmail: string | null;
  demo: boolean;
  onSignOut: () => void;
}) {
  const data = useGameStore((s) => s.data);
  const setTreasures = useGameStore((s) => s.setTreasures);
  const advanceDays = useGameStore((s) => s.advanceDays);
  const setBarnOpen = useGameStore((s) => s.setBarnOpen);
  const setProjectsOpen = useGameStore((s) => s.setProjectsOpen);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const setMenuOpen = useGameStore((s) => s.setMenuOpen);
  const quality = useGameStore((s) => s.quality);
  const setQuality = useGameStore((s) => s.setQuality);
  const resetGame = useGameStore((s) => s.resetGame);
  const exportJson = useGameStore((s) => s.exportJson);
  const importJson = useGameStore((s) => s.importJson);
  const showToast = useGameStore((s) => s.showToast);
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const undo = useGameStore((s) => s.undo);
  const undoDepth = useGameStore((s) => s.undoStack.length);

  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [menuExpanded, setMenuExpanded] = useState(false);

  // Меню закрывается по клику вне панели и по Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target) || menuButtonRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, setMenuOpen]);

  useEffect(() => {
    if (!menuOpen) setMenuExpanded(false);
  }, [menuOpen]);

  const barnTotal = data.resources.reduce((sum, item) => sum + (data.barn[item.key] ?? 0), 0);
  const date = fromAbs(data.calendar.current);
  const season = seasonOf(date);
  const campDay = campDayOf(data.calendar);
  const portions = data.provisions;
  const portionsDays = Math.floor(portions.stock / Math.max(1, portions.partySize));

  const handleAdvance = (days: number) => {
    const result = advanceDays(days);
    if (result.message) showToast(result.message, result.tone ?? (result.ok ? 'info' : 'warn'));
  };

  const handleExport = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `moria-farm-${data.day}-${data.week}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Файл состояния сохранён', 'success');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const result = importJson(text);
    showToast(result.message, result.ok ? 'success' : 'error');
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleReset = () => {
    if (window.confirm('Сбросить прогресс к началу истории? Это действие необратимо.')) {
      resetGame();
      setMenuOpen(false);
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <span className="brand-rune">ᛗ</span>
        <span className="brand-text">
          <b>Мория</b>
          <small>{SCREEN_LABEL[screen]}</small>
        </span>
      </div>

      <nav className="screen-nav" aria-label="Экраны">
        {(['cave', 'farm', 'chronicle'] as Screen[]).map((value) => (
          <button
            key={value}
            type="button"
            className={`screen-tab${screen === value ? ' is-active' : ''}`}
            onClick={() => setScreen(value)}
            title={SCREEN_LABEL[value]}
          >
            <span className="rune-icon" aria-hidden="true">
              {value === 'cave' ? 'ᚱ' : value === 'farm' ? 'ᚠ' : 'ᛊ'}
            </span>
            <span className="hide-sm">{value === 'cave' ? 'Пещера' : value === 'farm' ? 'Ферма' : 'Летопись'}</span>
          </button>
        ))}
      </nav>

      <div className="topbar-plates">
        <div className="plate plate-treasures">
          <span className="plate-label">Сокровища</span>
          <span className="treasure-row">
            <span className="coin" aria-hidden="true">
              ᛞ
            </span>
            <NumberField
              value={data.treasures}
              onChange={setTreasures}
              min={0}
              max={999999}
              step={1}
              compact
            />
          </span>
        </div>

        <div className={`plate plate-provisions${portionsDays <= 3 && portions.enabled ? ' is-low' : ''}`}>
          <span className="plate-label">Пайки</span>
          <span className="provisions-body">
            <b>{portions.stock}</b>
            <small>
              {portions.enabled ? `на ${portionsDays} ${daysWord(portionsDays)}` : 'счётчик выключен'}
            </small>
          </span>
        </div>

        <div className="plate plate-calendar">
          <span className="plate-label">Календарь Шира</span>
          <span className="calendar-body">
            <span className="calendar-row">
              <span className="calendar-cell calendar-date">
                <small>{SEASON_ICON[season] ? season : ''}</small>
                <b>{formatDate(date)}</b>
                <em>{date.y} г. Л.Ш.</em>
              </span>
              <span className="calendar-divider" />
              <span className="calendar-cell">
                <small>Поход</small>
                <b>{campDay}</b>
              </span>
            </span>
            <span className="calendar-actions">
              <button type="button" className="btn btn-small" onClick={() => handleAdvance(1)}>
                <span className="hide-sm">+</span>1 день
              </button>
              <button type="button" className="btn btn-small" onClick={() => handleAdvance(-1)}>
                −1
              </button>
              <button type="button" className="btn btn-small btn-primary" onClick={() => handleAdvance(7)}>
                <span className="hide-sm">+</span>7 дней
              </button>
            </span>
          </span>
        </div>
      </div>

      <div className="topbar-actions">
        <SyncBadge />
        <button
          type="button"
          className="btn btn-ghost barn-btn undo-btn"
          onClick={() => {
            const result = undo();
            showToast(result.message, result.ok ? 'success' : 'info');
          }}
          disabled={undoDepth === 0}
          aria-label="Отменить последнее действие"
          title={undoDepth > 0 ? `Отменить последнее действие (${undoDepth})` : 'Нет действий для отмены'}
        >
          <span aria-hidden="true">↶</span>
          <span className="btn-text">Отменить</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost barn-btn"
          onClick={() => setBarnOpen(true)}
          aria-label="Амбар и кухня"
          title="Амбар и кухня"
        >
          <span className="action-rune" aria-hidden="true">ᛟ</span>
          <span className="btn-text">Амбар</span>
          <span className="badge">{barnTotal}</span>
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setProjectsOpen(true)} aria-label="Проекты">
          <span className="action-rune" aria-hidden="true">ᛊ</span>
          <span className="btn-text">Проекты</span>
        </button>
        <button
          ref={menuButtonRef}
          type="button"
          className="btn btn-ghost menu-btn"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-label="Меню"
          title="Меню"
        >
          <span aria-hidden="true">☰</span>
        </button>
      </div>

      {menuOpen ? (
        <div ref={menuRef} className="menu-panel stone-frame">
          <div className="menu-user">
            <span className="muted">Пользователь</span>
            <b>{userEmail ?? (demo ? 'Демо-режим' : '—')}</b>
          </div>

          <button
            type="button"
            className="menu-row"
            onClick={() => setMenuExpanded(!menuExpanded)}
            aria-expanded={menuExpanded}
          >
            <span>Качество графики</span>
            <b>{QUALITY_LABEL[quality]}</b>
          </button>
          {menuExpanded ? (
            <div className="menu-quality">
              {(['high', 'medium', 'low'] as Quality[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`btn btn-small${quality === value ? ' btn-primary' : ''}`}
                  onClick={() => setQuality(value)}
                >
                  {QUALITY_LABEL[value]}
                </button>
              ))}
            </div>
          ) : null}

          <button type="button" className="menu-row" onClick={handleExport}>
            <span>Экспорт состояния</span>
            <span className="muted">JSON</span>
          </button>
          <button type="button" className="menu-row" onClick={() => fileRef.current?.click()}>
            <span>Импорт состояния</span>
            <span className="muted">JSON</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => void handleImport(event.target.files?.[0])}
          />
          <button type="button" className="menu-row menu-row-danger" onClick={handleReset}>
            <span>Сбросить прогресс</span>
            <span className="muted">↺</span>
          </button>
          {userEmail ? (
            <button type="button" className="menu-row menu-row-danger" onClick={onSignOut}>
              <span>Выйти</span>
              <span className="muted">⏻</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
