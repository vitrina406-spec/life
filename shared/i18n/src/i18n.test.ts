import { describe, expect, it } from 'vitest';
import { dictionaries, detectLang, translate, SUPPORTED } from './index';

function keys(o: unknown, p = ''): string[] {
  if (Array.isArray(o)) return [`${p}[${o.length}]`];
  if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => keys(v, p ? `${p}.${k}` : k));
  return [p];
}
describe('переводы', () => {
  it('во всех языках одинаковый набор ключей', () => {
    const base = keys(dictionaries.ru).sort();
    for (const l of SUPPORTED) expect(keys(dictionaries[l]).sort(), l).toEqual(base);
  });
  it('нет пустых строк', () => {
    for (const l of SUPPORTED) for (const k of keys(dictionaries[l])) if (!k.includes('[')) expect(translate(l, k).length, `${l}:${k}`).toBeGreaterThan(0);
  });
  it('определение языка', () => {
    expect(detectLang('uk')).toBe('uk'); expect(detectLang('de-AT')).toBe('de'); expect(detectLang('fr')).toBe('en'); expect(detectLang(undefined)).toBe('en');
  });
});
