import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { REMEMBER_KEY, SUPABASE_ANON_KEY, SUPABASE_URL, supabase, supabaseEnabled } from './supabase';
import { useGameStore, CACHE_KEY, CACHE_USER_KEY } from '../store';
import { defaultData, normalizeData } from '../data';
import type { GameData } from '../types';
import { mergeData } from './merge';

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

/**
 * Пустой payload = сид-строка из миграции ('{}') или null.
 * Такой снапшот НЕ является данными: применять его нельзя, иначе дефолты
 * затрут реальный прогресс на первом входе.
 */
function isPayloadEmpty(payload: unknown): boolean {
  if (payload === null || payload === undefined) return true;
  if (typeof payload !== 'object') return true;
  return Object.keys(payload as Record<string, unknown>).length === 0;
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

/**
 * Сохранение через прямой REST-запрос с keepalive: гарантированно доходит
 * до сервера при уходе со страницы (pagehide/hidden), где обычный async-
 * цепочки supabase-js могут не успеть завершиться.
 * Fire-and-forget: состояние store намеренно не трогаем — если запрос не
 * прошёл, при следующем входе dirty-правки слются через merge.
 */
function saveRemoteKeepalive(
  payload: GameData,
  baseRevision: number,
  userId: string,
  accessToken: string,
): void {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  const url = `${SUPABASE_URL}/rest/v1/${TABLE}?id=eq.${encodeURIComponent(ROW_ID)}&revision=eq.${baseRevision}`;
  try {
    void fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        payload,
        revision: baseRevision + 1,
        updated_by: userId,
      }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // flush — best effort
  }
}

type RemoteEventType = 'INSERT' | 'UPDATE' | 'DELETE';

function subscribeRemote(
  onRow: (row: RemoteRow | null, eventType: RemoteEventType) => void,
): () => void {
  if (!supabase) return () => undefined;
  const channel = supabase
    .channel('game_state_changes')
    .on(
      'postgres_changes',
      // Слушаем все события: UPDATE, INSERT (пересоздание строки) и DELETE.
      { event: '*', schema: 'public', table: TABLE, filter: `id=eq.${ROW_ID}` },
      (payload) => {
        const eventType = (payload.eventType as RemoteEventType) ?? 'UPDATE';
        if (eventType === 'DELETE') {
          onRow(null, eventType);
          return;
        }
        const row = payload.new as { payload?: unknown; revision?: number };
        if (row && typeof row.revision === 'number') {
          onRow({ payload: row.payload, revision: Number(row.revision) }, eventType);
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
  // Кэш принадлежит ушедшему аккаунту: чистим, чтобы его правки
  // не смешались с серверным состоянием следующего пользователя.
  clearUserCache();
  useGameStore.setState(() => ({
    data: defaultData(),
    dataVersion: 0,
    serverRevision: 0,
    savedVersion: 0,
  }));
}

/** Удаляет кэш состояния и пометку пользователя из localStorage. */
function clearUserCache(): void {
  localStorage.removeItem(CACHE_KEY);
  localStorage.removeItem(CACHE_USER_KEY);
}

/**
 * Сбрасывает состояние к дефолту и помечает кэш текущим пользователем.
 * Возвращает true, если кэш принадлежал другому аккаунту (его пришлось выбросить).
 */
function ensureCacheOwner(userId: string): boolean {
  const cachedUser = localStorage.getItem(CACHE_USER_KEY);
  if (cachedUser === userId) return false;
  const foreign = cachedUser !== null;
  if (foreign) {
    localStorage.removeItem(CACHE_KEY);
    useGameStore.setState(() => ({
      data: defaultData(),
      dataVersion: 0,
      serverRevision: 0,
      savedVersion: 0,
    }));
  }
  localStorage.setItem(CACHE_USER_KEY, userId);
  return foreign;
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

  // Актуальная сессия (id + access token) для синхронного keepalive-флеша.
  const sessionRef = useRef<Session | null>(session);
  sessionRef.current = session;

  useEffect(() => {
    if (!supabase || !session) {
      setLoaded(true);
      return;
    }
    let alive = true;
    // Смена аккаунта: кэш принадлежит предыдущему пользователю — выбрасываем,
    // чтобы чужие локальные правки не мержились с серверным состоянием.
    ensureCacheOwner(session.user.id);
    setLoaded(false);
    setSyncStatus('loading');

    void (async () => {
      try {
        const row = await fetchRemote();
        if (!alive) return;
        const state = useGameStore.getState();
        const dirty = state.dataVersion > state.savedVersion;
        const remoteData = row && !isPayloadEmpty(row.payload) ? normalizeData(row.payload) : null;

        if (remoteData && row) {
          if (dirty) {
            // Есть несохранённые локальные правки (в т.ч. пережившие деплой/рестарт):
            // сливаем с серверной версией и сохраняем, а НЕ затераем applyRemote.
            const versionAtMerge = state.dataVersion;
            const merged = mergeData(remoteData, state.data);
            const saved = await saveRemote(merged, row.revision, session.user.id);
            if (!alive) return;
            if (saved) {
              useGameStore.setState((s) => ({
                data: mergeData(merged, s.data),
                serverRevision: saved.revision,
                savedVersion: Math.max(s.savedVersion, versionAtMerge),
                syncStatus: 'saved',
              }));
              showToast('Изменения объединены с сервером', 'info');
            } else {
              useGameStore.setState({ serverRevision: row.revision, syncStatus: 'conflict' });
              showToast('Конфликт версий при загрузке — попробуем снова', 'warn');
            }
          } else {
            applyRemote(remoteData, row.revision);
          }
        } else {
          // На сервере нет строки или она пустая (сид '{}'): кэш не затираем,
          // отправляем локальное состояние на сервер.
          const versionAtStart = useGameStore.getState().dataVersion;
          if (row) {
            const saved = await saveRemote(useGameStore.getState().data, row.revision, session.user.id);
            if (!alive) return;
            if (saved) {
              useGameStore.setState((s) => ({
                serverRevision: saved.revision,
                savedVersion: Math.max(s.savedVersion, versionAtStart),
                syncStatus: 'saved',
              }));
            } else {
              setSyncStatus('conflict');
            }
          } else {
            await createRemote(useGameStore.getState().data, session.user.id);
            if (!alive) return;
            useGameStore.setState({
              serverRevision: 1,
              savedVersion: useGameStore.getState().dataVersion,
            });
          }
        }
        setSyncStatus('saved');
      } catch {
        if (alive) setSyncStatus('offline');
      } finally {
        if (alive) setLoaded(true);
      }
    })();

    const unsubscribe = subscribeRemote((row, eventType) => {
      if (!row) {
        // DELETE строки main: дожидаёмся пересоздания, локальное состояние не трогаем.
        return;
      }
      void (async () => {
        const state = useGameStore.getState();
        if (row.revision <= state.serverRevision) return;

        const hasDirty = state.dataVersion > state.savedVersion;
        if (hasDirty || isPayloadEmpty(row.payload)) {
          // Есть несохранённые локальные правки (или remote пуст): сливаем и сохраняем поверх.
          const versionAtMerge = state.dataVersion;
          const remoteData = isPayloadEmpty(row.payload) ? state.data : normalizeData(row.payload);
          const merged = mergeData(remoteData, state.data);
          const saved = await saveRemote(merged, row.revision, session.user.id);
          if (saved) {
            // Если за время запроса появились новые правки, применяем merged поверх
            // текущего состояния, чтобы их не потерять.
            useGameStore.setState((s) => ({
              data: mergeData(merged, s.data),
              serverRevision: saved.revision,
              savedVersion: Math.max(s.savedVersion, versionAtMerge),
              syncStatus: 'saved',
            }));
            showToast('Изменения объединены с другого устройства', 'info');
          } else {
            // кто-то ещё успел — оставляем локальные правки, следующий цикл сохранения разберётся
            useGameStore.setState({ serverRevision: row.revision, syncStatus: 'conflict' });
            showToast('Конфликт сохранений — попробуем объединить ещё раз', 'warn');
          }
        } else {
          applyRemote(normalizeData(row.payload), row.revision);
          showToast('Получены изменения с другого устройства', 'info');
        }
      })();
    });

    return () => {
      alive = false;
      unsubscribe();
    };
  }, [session, applyRemote, setSyncStatus, showToast]);

  // Функция сохранения — переиспользуемая
  const saveNow = async () => {
    const state = useGameStore.getState();
    if (!supabase || !session) return;
    if (state.dataVersion <= state.savedVersion) return; // нечего сохранять
    const versionAtStart = state.dataVersion;
    setSyncStatus('saving');
    try {
      const saved = await saveRemote(state.data, state.serverRevision, session.user.id);
      if (saved) {
        useGameStore.setState((s) => ({ serverRevision: saved.revision, savedVersion: Math.max(s.savedVersion, versionAtStart), syncStatus: 'saved' }));
        return;
      }
      // конфликт revision: читаем свежее и сливаем
      const fresh = await fetchRemote();
      if (fresh && !isPayloadEmpty(fresh.payload)) {
        const local = useGameStore.getState().data;
        const versionAtMerge = useGameStore.getState().dataVersion;
        const merged = mergeData(normalizeData(fresh.payload), local);
        const saved2 = await saveRemote(merged, fresh.revision, session.user.id);
        if (saved2) {
          useGameStore.setState((s) => ({
            data: mergeData(merged, s.data),
            serverRevision: saved2.revision,
            savedVersion: Math.max(s.savedVersion, versionAtMerge),
            syncStatus: 'saved',
          }));
          showToast('Изменения объединены', 'success');
        } else {
          useGameStore.setState({ serverRevision: fresh.revision, syncStatus: 'conflict' });
          showToast('Не удалось сохранить: конфликт версий, повторим', 'warn');
        }
      } else if (fresh) {
        // Пустой remote (сид): просто отправляем локальное состояние.
        const versionAtStart2 = useGameStore.getState().dataVersion;
        const saved2 = await saveRemote(useGameStore.getState().data, fresh.revision, session.user.id);
        if (saved2) {
          useGameStore.setState((s) => ({ serverRevision: saved2.revision, savedVersion: Math.max(s.savedVersion, versionAtStart2), syncStatus: 'saved' }));
        } else {
          setSyncStatus('conflict');
        }
      } else {
        setSyncStatus('conflict');
      }
    } catch {
      setSyncStatus('offline');
      if (retryRef.current === null) {
        retryRef.current = window.setTimeout(() => {
          retryRef.current = null;
          void saveNow();
        }, RETRY_MS);
      }
    }
  };

  // Debounce-эффект сохранения
  useEffect(() => {
    if (!supabase || !session || !loaded || dataVersion === 0) return;
    setSyncStatus('saving');

    const timer = window.setTimeout(() => {
      void saveNow();
    }, SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [dataVersion, loaded, session, setSyncStatus, showToast]);

  // Надёжный флеш при уходе со страницы: прямой REST-запрос с keepalive,
  // запускаемый синхронно в обработчике, чтобы он гарантированно ушёл.
  useEffect(() => {
    const flush = () => {
      const state = useGameStore.getState();
      const sess = sessionRef.current;
      if (!sess || state.dataVersion <= state.savedVersion) return;
      saveRemoteKeepalive(state.data, state.serverRevision, sess.user.id, sess.access_token);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', flush);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (retryRef.current !== null) window.clearTimeout(retryRef.current);
    };
  }, []);
}