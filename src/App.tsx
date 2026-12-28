import { useEffect, useRef } from 'react';
import { useGameStore } from './store';
import { signOut, useAuth, useGameSync } from './lib/sync';
import { supabaseEnabled } from './lib/supabase';
import type { Quality } from './types';
import { TopBar } from './components/TopBar';
import { LoginScreen } from './components/LoginScreen';
import { SidePanel } from './components/SidePanel';
import { BarnPanel } from './components/BarnPanel';
import { CraftPanel } from './components/CraftPanel';
import { ProjectsPanel } from './components/ProjectsPanel';
import { Toasts } from './components/ui';
import { CaveScene } from './scenes/CaveScene';
import { FarmScene } from './scenes/FarmScene';
import { ChronicleScene } from './scenes/ChronicleScene';

const QUALITY_KEY = 'moria-farm-quality';

function detectQuality(): Quality {
  const isSmall = window.matchMedia('(max-width: 767px)').matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (memory < 4 || cores <= 4) return 'low';
  if (isSmall) return 'medium';
  return 'high';
}

export default function App() {
  const { session, ready } = useAuth();
  useGameSync(session);

  const screen = useGameStore((s) => s.screen);
  const quality = useGameStore((s) => s.quality);
  const setQuality = useGameStore((s) => s.setQuality);
  const autoQualityRef = useRef(false);

  useEffect(() => {
    const saved = localStorage.getItem(QUALITY_KEY);
    if (saved === 'high' || saved === 'medium' || saved === 'low') {
      setQuality(saved);
      return;
    }
    autoQualityRef.current = true;
    setQuality(detectQuality());
  }, [setQuality]);

  // Пробный замер FPS: если авто-режим и кадры проседают, понижаем качество.
  // Ручной выбор (сохранённый в localStorage) авто-детектом не перезаписывается.
  useEffect(() => {
    let frames = 0;
    let start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      frames += 1;
      if (now - start >= 2500) {
        const fps = (frames * 1000) / (now - start);
        const state = useGameStore.getState();
        if (autoQualityRef.current && fps < 45) {
          if (state.quality === 'high') {
            state.setQuality('medium');
          } else if (state.quality === 'medium') {
            state.setQuality('low');
          }
        }
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    localStorage.setItem(QUALITY_KEY, quality);
  }, [quality]);

  // Прямые ссылки: ?screen=farm|cave|chronicle, ?type=farm&select=goats, ?select=tower
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const screenParam = params.get('screen');
    if (screenParam === 'farm' || screenParam === 'cave' || screenParam === 'chronicle') {
      useGameStore.getState().setScreen(screenParam);
    }
    const selectParam = params.get('select');
    if (selectParam) {
      const type = params.get('type');
      useGameStore.getState().select({
        type: type === 'farm' ? 'farm' : 'cave',
        id: selectParam,
      });
    }
  }, []);

  if (!ready) {
    return (
      <div className="boot-screen">
        <span className="brand-rune boot-rune">ᛗ</span>
        <p>Пробуждаем глубины Мории…</p>
      </div>
    );
  }

  if (supabaseEnabled && !session) {
    return <LoginScreen />;
  }

  return (
    <div className="app-shell" data-quality={quality}>
      <TopBar
        userEmail={session?.user.email ?? null}
        demo={!supabaseEnabled}
        onSignOut={() => void signOut()}
      />

      {!supabaseEnabled ? (
        <div className="demo-banner">
          Демо-режим: Supabase не подключён, прогресс хранится только в этом браузере
        </div>
      ) : null}

      <main className={`stage stage-${screen}`}>
        {screen === 'cave' ? <CaveScene /> : screen === 'farm' ? <FarmScene /> : <ChronicleScene />}
        <SidePanel />
      </main>

      <BarnPanel />
      <CraftPanel />
      <ProjectsPanel />
      <Toasts />
    </div>
  );
}
