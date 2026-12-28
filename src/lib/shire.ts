import type { ShireDate } from '../types';

/**
 * Календарь Шира: чистый перенос математики из автономного HTML-проекта
 * «Летопись похода». Здесь только вычисления, без DOM.
 */

/** Названия месяцев (именительный падеж). */
export const MONTHS = [
  'Послейоль',
  'Солмат',
  'Рете',
  'Астрон',
  'Тримидж',
  'Предлитие',
  'Послелитие',
  'Ведмат',
  'Халимат',
  'Винтерфилт',
  'Блотмат',
  'Предйоль',
] as const;

/** Названия месяцев (родительный падеж, для дат). */
export const MONTHS_GEN = [
  'Послейоля',
  'Солмата',
  'Рете',
  'Астрона',
  'Тримиджа',
  'Предлития',
  'Послелития',
  'Ведмата',
  'Халимата',
  'Винтерфилта',
  'Блотмата',
  'Предйоля',
] as const;

/** Названия особых дней года. */
export const SPECIAL_NAMES: Record<string, string> = {
  yule2: '2 Йоля',
  yule1: '1 Йоля',
  lithe1: '1 Литие',
  mid: 'День середины года',
  over: 'Перелитие',
  lithe2: '2 Литие',
};

/** Сезон по месяцу. */
export const SEASONS = [
  'Зима',
  'Зима',
  'Весна',
  'Весна',
  'Весна',
  'Лето',
  'Лето',
  'Лето',
  'Осень',
  'Осень',
  'Осень',
  'Зима',
] as const;

export const SEASON_ICON: Record<string, 'snow' | 'leaf' | 'sun'> = {
  Зима: 'snow',
  Весна: 'leaf',
  Лето: 'sun',
  Осень: 'leaf',
};

export const SEASON_FLAVOR: Record<string, string> = {
  Зима: 'Йоль близко. Дрова дороже золота.',
  Весна: 'Дороги раскисли, зато припасы свежи.',
  Лето: 'Долгие дни. Хорошее время для стройки.',
  Осень: 'Последняя луна осени уже в небе.',
};

export const MOON_NAMES = [
  'Новолуние',
  'Растущий серп',
  'Первая четверть',
  'Растущая луна',
  'Полнолуние',
  'Убывающая луна',
  'Последняя четверть',
  'Старый серп',
] as const;

export const JOURNAL_LABEL: Record<string, string> = {
  note: 'Заметка',
  plan: 'Проект',
  event: 'Событие',
};

/** Синодический месяц, дней. */
export const SYNODIC = 29.530588;

export function isLeap(y: number): boolean {
  return y % 4 === 0 && y % 100 !== 0;
}

/** Число дней до начала года y. */
export function daysBefore(y: number): number {
  return (y - 1) * 365 + Math.floor((y - 1) / 4) - Math.floor((y - 1) / 100);
}

/** Порядковый номер дня внутри года (0-based) для даты Шира. */
export function dayOfYear(d: ShireDate): number {
  const leapDay = isLeap(d.y) ? 1 : 0;
  if (d.s) {
    return {
      yule2: 0,
      lithe1: 181,
      mid: 182,
      over: 183,
      lithe2: 183 + leapDay,
      yule1: 364 + leapDay,
    }[d.s] as number;
  }
  const m = d.m ?? 0;
  const day = d.d ?? 1;
  return m < 6 ? 1 + m * 30 + day - 1 : 184 + leapDay + (m - 6) * 30 + day - 1;
}

/** Абсолютный день для даты Шира. */
export function abs(d: ShireDate): number {
  return daysBefore(d.y) + dayOfYear(d);
}

/** Дата Шира по абсолютному дню. */
export function fromAbs(a: number): ShireDate {
  let y = Math.floor(a / 365.2425) + 1;
  while (daysBefore(y) > a) y -= 1;
  while (daysBefore(y + 1) <= a) y += 1;
  const o = a - daysBefore(y);
  const L = isLeap(y) ? 1 : 0;
  if (o === 0) return { y, s: 'yule2' };
  if (o <= 180) return { y, m: Math.floor((o - 1) / 30), d: ((o - 1) % 30) + 1 };
  if (o === 181) return { y, s: 'lithe1' };
  if (o === 182) return { y, s: 'mid' };
  if (L && o === 183) return { y, s: 'over' };
  if (o === 183 + L) return { y, s: 'lithe2' };
  if (o === 364 + L) return { y, s: 'yule1' };
  const k = o - (184 + L);
  return { y, m: 6 + Math.floor(k / 30), d: (k % 30) + 1 };
}

/** Короткая дата: «12 Астрона» или «1 Литие». */
export function formatDate(d: ShireDate): string {
  if (d.s) return SPECIAL_NAMES[d.s] ?? d.s;
  return `${d.d} ${MONTHS_GEN[d.m ?? 0]}`;
}

/** Полная дата: «12 Астрона 1365 г. Л.Ш.». */
export function formatFull(a: number): string {
  const d = fromAbs(a);
  return `${formatDate(d)} ${d.y} г. Л.Ш.`;
}

/** Сезон для даты Шира. */
export function seasonOf(d: ShireDate): string {
  if (d.s) return d.s[0] === 'y' ? 'Зима' : 'Лето';
  return SEASONS[d.m ?? 0];
}

/** Группа месяца для фильтров и группировки: номер месяца, 'lithe' или 'yule'. */
export function monthGroup(d: ShireDate): string {
  if (d.s) return d.s[0] === 'y' ? 'yule' : 'lithe';
  return String(d.m);
}

/** Подпись группы для летописи. */
export function groupLabel(d: ShireDate): string {
  if (d.s) return d.s[0] === 'y' ? 'Йольские дни' : 'Литийские дни';
  return MONTHS[d.m ?? 0];
}

export interface DurinInfo {
  /** Сколько дней прошло с последнего Дня Дурина, 1 = сегодня. */
  since: number;
  /** Сколько дней до следующего Дня Дурина. */
  nextIn: number;
  last: number;
  next: number;
}

/** Счёт Дурина относительно абсолютного дня a. */
export function durinInfo(a: number, cfg: { m: number; d: number }): DurinInfo {
  const y = fromAbs(a).y;
  const t = abs({ y, m: cfg.m, d: cfg.d });
  const last = t <= a ? t : abs({ y: y - 1, m: cfg.m, d: cfg.d });
  const next = t > a ? t : abs({ y: y + 1, m: cfg.m, d: cfg.d });
  return { since: a - last + 1, nextIn: next - a, last, next };
}

/** Фаза луны 0..1 для абсолютного дня. */
export function moonPhase(a: number, startAbs: number): number {
  const age = (((a - startAbs) % SYNODIC) + SYNODIC) % SYNODIC;
  return age / SYNODIC;
}

export function moonName(phase: number): string {
  return MOON_NAMES[Math.round(phase * 8) % 8];
}

/** Русская форма множественного числа. */
export function plural(n: number, one: string, few: string, many: string): string {
  const value = Math.abs(n);
  const x = value % 10;
  const z = value % 100;
  if (x === 1 && z !== 11) return one;
  if (x >= 2 && x <= 4 && (z < 12 || z > 14)) return few;
  return many;
}

export const daysWord = (n: number) => plural(n, 'день', 'дня', 'дней');
export const portionsWord = (n: number) => plural(n, 'порция', 'порции', 'порций');
export const eatersWord = (n: number) => plural(n, 'едок', 'едока', 'едоков');

/** Нормализует прогресс проекта шагом 10. */
export function clampProgress(v: number): number {
  const n = Math.round((Number(v) || 0) / 10) * 10;
  return Math.min(100, Math.max(0, n));
}
