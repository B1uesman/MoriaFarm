import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store';
import { RESOURCES } from '../data';
import type { Quality, SyncStatus } from '../types';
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

function SyncBadge() {
  const status = useGameStore((s) => s.syncStatus);
  return (
    <span className={`sync-badge sync-${status}`} title="Состояние синхронизации">
      <i />
      {SYNC_LABEL[status]}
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
  const advanceDay = useGameStore((s) => s.advanceDay);
  const advanceWeek = useGameStore((s) => s.advanceWeek);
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

  const barnTotal = RESOURCES.reduce((sum, item) => sum + (data.barn[item.key] ?? 0), 0);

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
          <small>{screen === 'farm' ? 'Ферма Трима' : 'Пещера Трима'}</small>
        </span>
      </div>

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
              step={10}
              compact
            />
          </span>
        </div>

        <div className="plate plate-calendar">
          <span className="plate-label">Календарь</span>
          <span className="calendar-body">
            <span className="calendar-row">
              <span className="calendar-cell">
                <small>День</small>
                <b>{data.day}</b>
              </span>
              <span className="calendar-divider" />
              <span className="calendar-cell">
                <small>Неделя</small>
                <b>{data.week}</b>
              </span>
            </span>
            <span className="calendar-actions">
              <button type="button" className="btn btn-small" onClick={advanceDay}>
                <span className="hide-sm">След. </span>день
              </button>
              <button type="button" className="btn btn-small btn-primary" onClick={advanceWeek}>
                <span className="hide-sm">След. </span>неделя
              </button>
            </span>
          </span>
        </div>
      </div>

      <div className="topbar-actions">
        <SyncBadge />
        <button
          type="button"
          className="btn btn-ghost barn-btn"
          onClick={() => setBarnOpen(true)}
          title="Амбар"
        >
          <span aria-hidden="true">ᛟ</span>
          <span className="btn-text">Амбар</span>
          <span className="badge">{barnTotal}</span>
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setProjectsOpen(true)}>
          <span aria-hidden="true">ᛊ</span>
          <span className="btn-text">Проекты</span>
        </button>
        <button
          ref={menuButtonRef}
          type="button"
          className="btn btn-ghost menu-btn"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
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
