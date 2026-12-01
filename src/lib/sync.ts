import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { REMEMBER_KEY, supabase, supabaseEnabled } from './supabase';
import { useGameStore } from '../store';
import { normalizeData } from '../data';
import type { GameData } from '../types';

interface RemoteRow {
  payload: unknown;
  revision: number;
}

const TABLE = 'game_state';
const ROW_ID = 'main';
const SAVE_DEBOUNCE_MS = 600;
const RETRY_MS = 5000;

async function fetchRemote(): Promise<RemoteRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(TABLE)
    .select('payload, revision')
    .eq('id', ROW_ID)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { payload: data.payload, revision: Number(data.revision) };
}

async function createRemote(payload: GameData, userId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from(TABLE)
    .upsert({ id: ROW_ID, payload, revision: 1, updated_by: userId }, { onConflict: 'id' });
  if (error) throw error;
}

async function saveRemote(
  payload: GameData,
  baseRevision: number,
  userId: string,
): Promise<RemoteRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(TABLE)
    .update({
      payload,
      revision: baseRevision + 1,
      updated_by: userId,
    })
    .eq('id', ROW_ID)
    .eq('revision', baseRevision)
    .select('payload, revision')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { payload: data.payload, revision: Number(data.revision) };
}

function subscribeRemote(onRow: (row: RemoteRow) => void): () => void {
  if (!supabase) return () => undefined;
  const channel = supabase
    .channel('game_state_changes')
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: TABLE, filter: `id=eq.${ROW_ID}` },
      (payload) => {
        const row = payload.new as { payload?: unknown; revision?: number };
        if (row && typeof row.revision === 'number') {
          onRow({ payload: row.payload, revision: Number(row.revision) });
        }
      },
    )
    .subscribe();
  return () => {
    if (supabase) void supabase.removeChannel(channel);
  };
}

export async function signIn(
  email: string,
  password: string,
  remember: boolean,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase не настроен' };
  localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Неверный логин или пароль' };
  return { error: null };
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
  localStorage.removeItem(REMEMBER_KEY);
}

export function useAuth(): { session: Session | null; ready: boolean } {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabaseEnabled);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { session, ready };
}

/**
 * Загружает общее состояние при входе, слушает realtime-обновления
 * и сохраняет локальные правки с проверкой revision.
 */
export function useGameSync(session: Session | null): void {
  const setSyncStatus = useGameStore((s) => s.setSyncStatus);
  const applyRemote = useGameStore((s) => s.applyRemote);
  const showToast = useGameStore((s) => s.showToast);
  const dataVersion = useGameStore((s) => s.dataVersion);
  const [loaded, setLoaded] = useState(false);
  const retryRef = useRef<number | null>(null);

  useEffect(() => {
    if (!supabase || !session) {
      setLoaded(true);
      return;
    }
    let alive = true;
    setLoaded(false);
    setSyncStatus('loading');

    void (async () => {
      try {
        const row = await fetchRemote();
        if (!alive) return;
        if (row) {
          applyRemote(normalizeData(row.payload), row.revision);
        } else {
          const state = useGameStore.getState();
          await createRemote(state.data, session.user.id);
          if (!alive) return;
          useGameStore.setState({ serverRevision: 1 });
        }
        setSyncStatus('saved');
      } catch {
        if (alive) setSyncStatus('offline');
      } finally {
        if (alive) setLoaded(true);
      }
    })();

    const unsubscribe = subscribeRemote((row) => {
      const state = useGameStore.getState();
      if (row.revision > state.serverRevision) {
        applyRemote(normalizeData(row.payload), row.revision);
        showToast('Получены изменения с другого устройства', 'info');
      }
    });

    return () => {
      alive = false;
      unsubscribe();
    };
  }, [session, applyRemote, setSyncStatus, showToast]);

  useEffect(() => {
    if (!supabase || !session || !loaded || dataVersion === 0) return;
    setSyncStatus('saving');

    const timer = window.setTimeout(() => {
      void (async () => {
        const state = useGameStore.getState();
        try {
          const saved = await saveRemote(state.data, state.serverRevision, session.user.id);
          if (saved) {
            useGameStore.setState({ serverRevision: saved.revision, syncStatus: 'saved' });
            return;
          }
          const fresh = await fetchRemote();
          if (fresh) applyRemote(normalizeData(fresh.payload), fresh.revision);
          setSyncStatus('conflict');
          showToast('Кто-то сохранил изменения раньше — загружена свежая версия', 'warn');
        } catch {
          setSyncStatus('offline');
          if (retryRef.current === null) {
            retryRef.current = window.setTimeout(() => {
              retryRef.current = null;
              const retry = useGameStore.getState();
              retry.setSyncStatus('saving');
              void saveRemote(retry.data, retry.serverRevision, session.user.id)
                .then((saved) => {
                  if (saved) {
                    useGameStore.setState({ serverRevision: saved.revision, syncStatus: 'saved' });
                  }
                })
                .catch(() => useGameStore.getState().setSyncStatus('offline'));
            }, RETRY_MS);
          }
        }
      })();
    }, SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [dataVersion, loaded, session, applyRemote, setSyncStatus, showToast]);

  useEffect(() => {
    return () => {
      if (retryRef.current !== null) window.clearTimeout(retryRef.current);
    };
  }, []);
}
