import { formatMinor, normalizeTimezone } from '@life/types';
import { LOCALES, type Lang } from '@life/i18n';

export const money = (minor: number, currency: string, lang: Lang) => formatMinor(minor, currency, LOCALES[lang]);
export const COMMON_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'PLN', 'CZK', 'UAH', 'RUB', 'KZT', 'TRY', 'GEL', 'AED', 'CAD', 'JPY'];
export function allTimezones(): string[] {
  try { return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('timeZone'); } catch { return ['UTC', 'Europe/Berlin', 'Europe/Kyiv', 'Europe/Moscow']; }
}
export const deviceTimezone = () => normalizeTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
export function greetingKey(hour: number): 'morning' | 'day' | 'evening' | 'night' {
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'day' : hour >= 18 && hour < 23 ? 'evening' : 'night';
}
export function localHour(tz: string): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
}
/** <input type="datetime-local"> ↔ ISO c учётом пояса пользователя */
export function isoToLocalInput(iso: string | null, tz: string): string {
  if (!iso) return '';
  const p = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  return p.replace(' ', 'T');
}
export function localInputToIso(value: string, tz: string): string | null {
  if (!value) return null;
  const naive = new Date(value + ':00Z').getTime();
  const guessOffset = (t: number) => { const d = new Date(t); const loc = new Date(d.toLocaleString('en-US', { timeZone: tz })); return loc.getTime() - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' })).getTime(); };
  let t = naive - guessOffset(naive);
  t = naive - guessOffset(t);
  return new Date(t).toISOString();
}

/** Части суммы для крупной вёрстки. Деление на 10^digits — только для отображения, хранение остаётся в minor units. */
export function moneyParts(minor: number, currency: string, locale: string) {
  const nf = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
  const digits = nf.resolvedOptions().maximumFractionDigits ?? 2;
  const value = minor / 10 ** digits;
  const parts = nf.formatToParts(value);
  const pick = (t: string) => parts.filter((x) => x.type === t).map((x) => x.value).join('');
  const integer = parts.filter((x) => ['integer', 'group'].includes(x.type)).map((x) => x.value).join('');
  return { sign: pick('minusSign'), integer, decimal: digits ? pick('decimal') : '', fraction: digits ? pick('fraction') : '', symbol: pick('currency'), label: nf.format(value) };
}
