/**
 * Деньги хранятся целым числом минимальных единиц (центы, копейки).
 * Числа с плавающей точкой для денег не используются: разбор строки идёт посимвольно.
 */
const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX']);

export function minorDigits(currency: string): number {
  return ZERO_DECIMAL.has(currency.toUpperCase()) ? 0 : 2;
}

/** "45", "45.5", "45,50", "1 234,5" -> целое число минимальных единиц. Бросает Error при неверном формате. */
export function toMinor(input: string | number, currency: string): number {
  const digits = minorDigits(currency);
  let s = String(input).trim().replace(/[\s ']/g, '');
  if (!s) throw new Error('empty_amount');
  // запятая или точка как десятичный разделитель; если обе, последняя — десятичная
  const lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.');
  const decPos = Math.max(lastComma, lastDot);
  let intPart = s, fracPart = '';
  if (decPos >= 0) { intPart = s.slice(0, decPos); fracPart = s.slice(decPos + 1); }
  intPart = intPart.replace(/[.,]/g, '');
  let sign = 1;
  if (intPart.startsWith('-')) { sign = -1; intPart = intPart.slice(1); }
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) throw new Error('invalid_amount');
  if (!intPart && !fracPart) throw new Error('invalid_amount');
  if (fracPart.length > digits) {
    // лишние знаки допустимы только если это нули
    if (/[1-9]/.test(fracPart.slice(digits))) throw new Error('too_many_decimals');
    fracPart = fracPart.slice(0, digits);
  }
  const frac = fracPart.padEnd(digits, '0');
  const whole = BigInt(intPart || '0') * BigInt(10 ** digits) + BigInt(frac || '0');
  if (whole > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('amount_too_large');
  return sign * Number(whole);
}

/** Целое число минимальных единиц -> строка вида "-1234.50" (для вычислений и экспорта CSV). */
export function minorToDecimalString(minor: number, currency: string): string {
  const digits = minorDigits(currency);
  const neg = minor < 0;
  const abs = BigInt(Math.abs(minor));
  const base = BigInt(10 ** digits);
  const whole = abs / base, frac = abs % base;
  const f = digits ? '.' + frac.toString().padStart(digits, '0') : '';
  return (neg ? '-' : '') + whole.toString() + f;
}

/** Форматирование для показа пользователю в его локали. */
export function formatMinor(minor: number, currency: string, locale: string): string {
  const digits = minorDigits(currency);
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits })
      .format(Number(minorToDecimalString(minor, currency)));
  } catch {
    return minorToDecimalString(minor, currency) + ' ' + currency;
  }
}
