/** Работа с часовыми поясами без внешних библиотек (Intl). Все моменты времени — UTC, «день» считается в поясе пользователя. */

export function isValidTimezone(tz: string): boolean {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

/**
 * Устаревшие названия поясов, которые ещё отдают некоторые браузеры/WebView (ICU), но которых нет в
 * актуальной базе tzdata PostgreSQL. Приводим к каноническим, иначе SQL `AT TIME ZONE` падает.
 */
export const TIMEZONE_ALIASES: Record<string, string> = {
  'Europe/Kiev': 'Europe/Kyiv', 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Atlantic/Faeroe': 'Atlantic/Faroe',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'Pacific/Truk': 'Pacific/Chuuk',
  'Asia/Thimbu': 'Asia/Thimphu', 'Asia/Ulan_Bator': 'Asia/Ulaanbaatar', 'America/Godthab': 'America/Nuuk',
};
export const normalizeTimezone = (tz: string): string => TIMEZONE_ALIASES[tz] ?? tz;

interface Parts { y: number; m: number; d: number; h: number; mi: number; s: number }

function partsInZone(date: Date, tz: string): Parts {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(date)) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return { y: o.year!, m: o.month!, d: o.day!, h: o.hour!, mi: o.minute!, s: o.second! };
}

/** Смещение пояса относительно UTC в миллисекундах на указанный момент. */
export function tzOffsetMs(date: Date, tz: string): number {
  const p = partsInZone(date, tz);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Локальная дата в поясе: "2026-03-29". */
export function localDateString(date: Date, tz: string): string {
  const p = partsInZone(date, tz);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

/** UTC-момент локальной полуночи указанной даты (учитывает переход на летнее/зимнее время). */
export function zonedMidnightUtc(dateStr: string, tz: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  const naive = Date.UTC(y, m - 1, d, 0, 0, 0);
  let guess = naive - tzOffsetMs(new Date(naive), tz);
  // уточняем: смещение могло измениться между naive и guess
  guess = naive - tzOffsetMs(new Date(guess), tz);
  return new Date(guess);
}

export function addDaysStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Границы локального дня [start, end) в UTC. */
export function dayBounds(now: Date, tz: string): { start: Date; end: Date; date: string } {
  const date = localDateString(now, tz);
  return { date, start: zonedMidnightUtc(date, tz), end: zonedMidnightUtc(addDaysStr(date, 1), tz) };
}

/** Границы локального календарного месяца [start, end) в UTC. */
export function monthBounds(now: Date, tz: string): { start: Date; end: Date; key: string } {
  const date = localDateString(now, tz);
  const [y, m] = date.split('-').map(Number) as [number, number];
  const first = `${y}-${String(m).padStart(2, '0')}-01`;
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const next = `${ny}-${String(nm).padStart(2, '0')}-01`;
  return { key: first.slice(0, 7), start: zonedMidnightUtc(first, tz), end: zonedMidnightUtc(next, tz) };
}

/**
 * Локальное время в поясе пользователя ("2026-12-02T15:00") -> момент в UTC.
 * Возвращает null, если строка не соответствует формату или такой даты не существует.
 */
export function zonedLocalToUtc(local: string, tz: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?$/.exec(local.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const naive = Date.UTC(y, mo - 1, d, h, mi, 0);
  const check = new Date(naive);
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null; // например 31 февраля
  let guess = naive - tzOffsetMs(new Date(naive), tz);
  guess = naive - tzOffsetMs(new Date(guess), tz); // уточнение на границе летнего/зимнего времени
  return new Date(guess);
}
