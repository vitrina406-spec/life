import { describe, expect, it } from 'vitest';
import { greetingKey, isoToLocalInput, localInputToIso, moneyParts } from './format';

describe('datetime-local ↔ ISO с учётом пояса пользователя', () => {
  it('Киев (UTC+2 зимой): 09:30 локально = 07:30Z', () => {
    expect(localInputToIso('2026-01-15T09:30', 'Europe/Kyiv')).toBe('2026-01-15T07:30:00.000Z');
    expect(isoToLocalInput('2026-01-15T07:30:00.000Z', 'Europe/Kyiv')).toBe('2026-01-15T09:30');
  });
  it('летнее время (Берлин UTC+2 в июле)', () => {
    expect(localInputToIso('2026-07-01T12:00', 'Europe/Berlin')).toBe('2026-07-01T10:00:00.000Z');
  });
  it('круговое преобразование стабильно', () => {
    const iso = localInputToIso('2026-03-10T18:45', 'America/New_York')!;
    expect(isoToLocalInput(iso, 'America/New_York')).toBe('2026-03-10T18:45');
  });
  it('пустое значение → null', () => { expect(localInputToIso('', 'UTC')).toBeNull(); expect(isoToLocalInput(null, 'UTC')).toBe(''); });
});
describe('greetingKey', () => {
  it('границы времени суток', () => {
    expect([4, 5, 11, 12, 17, 18, 22, 23].map(greetingKey)).toEqual(['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night']);
  });
});

describe('moneyParts: розкладання суми для великої верстки', () => {
  it('ділить на цілі, дробову частину та символ без втрати копійок', () => {
    const p = moneyParts(15623040, 'UAH', 'uk-UA');
    expect(p.integer.replace(/\s/g, '')).toBe('156230');
    expect(p.fraction).toBe('40');
    expect(p.symbol).toBe('₴');
  });
  it('від’ємна сума зберігає знак, нуль копійок не губиться', () => {
    const p = moneyParts(-35850, 'UAH', 'uk-UA');
    expect(p.sign).not.toBe('');
    expect(p.fraction).toBe('50');
    expect(moneyParts(500, 'UAH', 'uk-UA').fraction).toBe('00');
  });
  it('валюта без копійок (JPY) не має дробової частини', () => {
    const p = moneyParts(1200, 'JPY', 'en-US');
    expect(p.fraction).toBe('');
    expect(p.integer).toBe('1,200');
  });
});
