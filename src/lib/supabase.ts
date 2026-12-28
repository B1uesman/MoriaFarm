import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** Тестовый режим: отключает авторизацию и Supabase, работает только localStorage. */
const authDisabled = ['1', 'true', 'yes'].includes(
  String(import.meta.env.VITE_DISABLE_AUTH ?? '').toLowerCase(),
);

export const REMEMBER_KEY = 'moria-farm-remember';

/** Публичные реквизиты для прямого REST-вызова с keepalive (flush при уходе страницы). */
export const SUPABASE_URL = url ?? '';
export const SUPABASE_ANON_KEY = anonKey ?? '';

export const supabaseEnabled = !authDisabled && Boolean(url && anonKey);

/**
 * Сессия пишется в localStorage при «Запомнить меня», иначе — в sessionStorage.
 * Флаг выставляется до вызова signInWithPassword, поэтому клиент читает уже нужное хранилище.
 */
const authStorage = {
  getItem(key: string): string | null {
    const persistent = localStorage.getItem(REMEMBER_KEY) === '1';
    return (persistent ? localStorage : sessionStorage).getItem(key);
  },
  setItem(key: string, value: string): void {
    const persistent = localStorage.getItem(REMEMBER_KEY) === '1';
    (persistent ? localStorage : sessionStorage).setItem(key, value);
  },
  removeItem(key: string): void {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(url!, anonKey!, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;
