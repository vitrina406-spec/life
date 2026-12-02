import { describe, expect, it } from 'vitest';
import { dayBounds, localDateString, monthBounds, zonedMidnightUtc, addDaysStr, isValidTimezone, normalizeTimezone } from './time';

describe('часовые пояса', () => {
  it('локальная дата отличается от UTC-даты', () => {
    // 23:30 UTC 10 января = 00:30 11 января в Берлине (UTC+1)
    expect(localDateString(new Date('2026-01-10T23:30:00Z'), 'Europe/Berlin')).toBe('2026-01-11');
    expect(localDateString(new Date('2026-01-10T23:30:00Z'), 'America/Los_Angeles')).toBe('2026-01-10');
  });
  it('день с переходом на летнее время длится 23 часа (Берлин, 29.03.2026)', () => {
    const b = dayBounds(new Date('2026-03-29T12:00:00Z'), 'Europe/Berlin');
    expect(b.date).toBe('2026-03-29');
    expect((b.end.getTime() - b.start.getTime()) / 3600000).toBe(23);
    expect(b.start.toISOString()).toBe('2026-03-28T23:00:00.000Z');
  });
  it('день с переходом на зимнее время длится 25 часов (Берлин, 25.10.2026)', () => {
    const b = dayBounds(new Date('2026-10-25T12:00:00Z'), 'Europe/Berlin');
    expect((b.end.getTime() - b.start.getTime()) / 3600000).toBe(25);
  });
  it('пояс с половинным смещением (Индия)', () => {
    expect(zonedMidnightUtc('2026-06-01', 'Asia/Kolkata').toISOString()).toBe('2026-05-31T18:30:00.000Z');
  });
  it('граница месяца', () => {
    const m = monthBounds(new Date('2026-12-31T23:30:00Z'), 'Europe/Berlin'); // уже 1 января по Берлину
    expect(m.key).toBe('2027-01');
    expect(m.start.toISOString()).toBe('2026-12-31T23:00:00.000Z');
  });
  it('addDaysStr и валидация пояса', () => {
    expect(addDaysStr('2026-02-28', 1)).toBe('2026-03-01');
    expect(isValidTimezone('Europe/Kyiv')).toBe(true);
    expect(isValidTimezone('Mars/Base')).toBe(false);
  });
});

describe('normalizeTimezone', () => {
  it('приводит устаревшие названия к каноническим', () => {
    expect(normalizeTimezone('Europe/Kiev')).toBe('Europe/Kyiv');
    expect(normalizeTimezone('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(normalizeTimezone('Europe/Berlin')).toBe('Europe/Berlin');
  });
});

import { zonedLocalToUtc } from './time';
describe('zonedLocalToUtc', () => {
  const iso = (s: string, tz: string) => zonedLocalToUtc(s, tz)?.toISOString() ?? null;
  it('переводит локальное время в UTC с учётом зимнего и летнего времени', () => {
    expect(iso('2026-12-02T15:00', 'Europe/Berlin')).toBe('2026-12-02T14:00:00.000Z');
    expect(iso('2026-07-02T15:00', 'Europe/Berlin')).toBe('2026-07-02T13:00:00.000Z');
    expect(iso('2026-12-02T15:00', 'Europe/Kyiv')).toBe('2026-12-02T13:00:00.000Z');
    expect(iso('2026-12-02T15:00', 'America/New_York')).toBe('2026-12-02T20:00:00.000Z');
  });
  it('отклоняет неверные строки и несуществующие даты', () => {
    expect(iso('2026-02-31T10:00', 'UTC')).toBeNull();
    expect(iso('tomorrow', 'UTC')).toBeNull();
    expect(iso('2026-12-02T25:00', 'UTC')).toBeNull();
  });
});
