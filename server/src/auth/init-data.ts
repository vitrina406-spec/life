import { createHmac, timingSafeEqual } from 'node:crypto';

export interface TelegramUser {
  id: number; first_name: string; last_name?: string; username?: string; language_code?: string; is_premium?: boolean;
}
export interface ValidInitData { user: TelegramUser; authDate: number; startParam?: string }

export class InitDataError extends Error {
  constructor(public readonly code: 'missing_hash' | 'bad_hash' | 'expired' | 'bad_auth_date' | 'bad_user' | 'empty') { super(code); }
}

function hmac(key: string | Buffer, data: string): Buffer { return createHmac('sha256', key).update(data).digest(); }

function check(pairs: [string, string][], excluded: string[], botToken: string, given: Buffer): boolean {
  const dcs = pairs.filter(([k]) => !excluded.includes(k)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = hmac('WebAppData', botToken); // HMAC_SHA256(key="WebAppData", data=bot_token)
  const expected = hmac(secret, dcs);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/**
 * Проверка Telegram Mini App initData по токену бота (официальный алгоритм).
 * Не доверяет ничему, кроме подписи; проверяет срок жизни auth_date.
 */
export function validateInitData(initData: string, botToken: string, opts: { maxAgeSeconds: number; nowMs?: number }): ValidInitData {
  if (!initData || initData.length > 8192) throw new InitDataError('empty');
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) throw new InitDataError('missing_hash');
  const pairs = Array.from(params.entries());
  const given = Buffer.from(hash, 'hex');
  // Основной вариант: исключается только hash. Запасной (если есть signature): исключаются hash и signature.
  // Оба требуют знания токена бота, подделать подпись без него нельзя.
  const ok = check(pairs, ['hash'], botToken, given) || (params.has('signature') && check(pairs, ['hash', 'signature'], botToken, given));
  if (!ok) throw new InitDataError('bad_hash');

  const authDate = Number(params.get('auth_date'));
  if (!Number.isInteger(authDate) || authDate <= 0) throw new InitDataError('bad_auth_date');
  const now = Math.floor((opts.nowMs ?? Date.now()) / 1000);
  if (authDate > now + 60) throw new InitDataError('bad_auth_date'); // из будущего
  if (now - authDate > opts.maxAgeSeconds) throw new InitDataError('expired');

  let user: TelegramUser;
  try { user = JSON.parse(params.get('user') ?? ''); } catch { throw new InitDataError('bad_user'); }
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0 || typeof user.first_name !== 'string') throw new InitDataError('bad_user');
  return { user, authDate, startParam: params.get('start_param') ?? undefined };
}

/** Для тестов и dev: строит корректно подписанную строку initData. */
export function signInitData(fields: Record<string, string>, botToken: string): string {
  const pairs = Object.entries(fields);
  const dcs = pairs.sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const hash = hmac(hmac('WebAppData', botToken), dcs).toString('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}
