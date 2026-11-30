import { describe, expect, it } from 'vitest';
import { formatMinor, minorToDecimalString, toMinor } from './money';

describe('деньги без float', () => {
  it('разбор строк', () => {
    expect(toMinor('45', 'EUR')).toBe(4500);
    expect(toMinor('45,5', 'EUR')).toBe(4550);
    expect(toMinor('1 234,56', 'EUR')).toBe(123456);
    expect(toMinor('1,234.56', 'EUR')).toBe(123456);
    expect(toMinor('0.1', 'EUR') + toMinor('0.2', 'EUR')).toBe(30); // в float было бы 0.30000000000000004
    expect(toMinor('500', 'JPY')).toBe(500);
    expect(toMinor('19.990', 'EUR')).toBe(1999);
  });
  it('отклоняет неверные значения', () => {
    expect(() => toMinor('abc', 'EUR')).toThrow();
    expect(() => toMinor('', 'EUR')).toThrow();
    expect(() => toMinor('1.234', 'EUR')).toThrow('too_many_decimals');
    expect(() => toMinor('99999999999999999999', 'EUR')).toThrow('amount_too_large');
  });
  it('обратное преобразование', () => {
    expect(minorToDecimalString(123456, 'EUR')).toBe('1234.56');
    expect(minorToDecimalString(-5, 'EUR')).toBe('-0.05');
    expect(minorToDecimalString(500, 'JPY')).toBe('500');
  });
  it('форматирование в локали', () => {
    expect(formatMinor(123456, 'EUR', 'de-DE')).toContain('1.234,56');
    expect(formatMinor(123456, 'EUR', 'en-US')).toBe('€1,234.56');
  });
});
