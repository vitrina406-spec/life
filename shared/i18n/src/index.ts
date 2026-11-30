import { ru } from './ru';
import { en } from './en';
import { de } from './de';
import { uk } from './uk';

type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? readonly Widen<U>[] : { [K in keyof T]: Widen<T[K]> };
/** Структура словаря = структура русского (базового) словаря. Пропуск ключа в другом языке — ошибка компиляции. */
export type Dict = Widen<typeof ru>;
export type Lang = 'ru' | 'en' | 'de' | 'uk';

export const dictionaries: Record<Lang, Dict> = { ru, en, de, uk };
export const SUPPORTED: Lang[] = ['ru', 'en', 'de', 'uk'];
export const LANG_NAMES: Record<Lang, string> = { ru: 'Русский', en: 'English', de: 'Deutsch', uk: 'Українська' };
export const LOCALES: Record<Lang, string> = { ru: 'ru-RU', en: 'en-US', de: 'de-DE', uk: 'uk-UA' };

export function detectLang(code?: string | null): Lang {
  const c = (code ?? '').slice(0, 2).toLowerCase();
  return (SUPPORTED as string[]).includes(c) ? (c as Lang) : 'en';
}

type Path<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends readonly unknown[] ? `${P}${K}` : Path<T[K], `${P}${K}.`>;
}[keyof T & string];
export type TKey = Path<Dict>;

export function translate(lang: Lang, key: string): string {
  let cur: unknown = dictionaries[lang];
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && part in (cur as object)) cur = (cur as Record<string, unknown>)[part];
    else return key;
  }
  return typeof cur === 'string' ? cur : key;
}
export function translateList(lang: Lang, key: string): string[] {
  let cur: unknown = dictionaries[lang];
  for (const part of key.split('.')) cur = (cur as Record<string, unknown> | undefined)?.[part];
  return Array.isArray(cur) ? (cur as string[]) : [];
}

export function formatDate(date: Date | string, lang: Lang, tz: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { timeZone: tz, ...(opts ?? { day: 'numeric', month: 'long' }) }).format(typeof date === 'string' ? new Date(date) : date);
}
export { defaultCategories } from './categories';
