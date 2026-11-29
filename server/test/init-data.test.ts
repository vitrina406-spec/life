import { describe, expect, it } from 'vitest';
import { InitDataError, signInitData, validateInitData } from '../src/auth/init-data';

const TOKEN = '123456:TEST_BOT_TOKEN_for_unit_tests_only';
const now = Math.floor(Date.now() / 1000);
const user = JSON.stringify({ id: 42, first_name: 'Аня', username: 'anya', language_code: 'ru' });
const mk = (extra: Record<string, string> = {}, authDate = now) => signInitData({ auth_date: String(authDate), query_id: 'AAH', user, ...extra }, TOKEN);
const code = (fn: () => unknown) => { try { fn(); } catch (e) { return (e as InitDataError).code; } return 'no-error'; };
const opts = { maxAgeSeconds: 3600 };

describe('Telegram initData', () => {
  it('принимает корректно подписанные данные', () => {
    const v = validateInitData(mk(), TOKEN, opts);
    expect(v.user.id).toBe(42); expect(v.user.first_name).toBe('Аня');
  });
  it('принимает данные с полем signature (запасной вариант проверки)', () => {
    // подпись считается по всем полям кроме hash, включая signature
    expect(validateInitData(mk({ signature: 'abc' }), TOKEN, opts).user.id).toBe(42);
  });
  it('отклоняет подпись другого токена бота', () => {
    expect(code(() => validateInitData(signInitData({ auth_date: String(now), user }, 'other:token_value_xx'), TOKEN, opts))).toBe('bad_hash');
  });
  it('отклоняет изменённые данные (подмена user id)', () => {
    const tampered = mk().replace(encodeURIComponent('"id":42'), encodeURIComponent('"id":43'));
    expect(tampered).not.toBe(mk());
    expect(code(() => validateInitData(tampered, TOKEN, opts))).toBe('bad_hash');
  });
  it('отклоняет данные без hash и с некорректным hash', () => {
    expect(code(() => validateInitData(`auth_date=${now}&user=${encodeURIComponent(user)}`, TOKEN, opts))).toBe('missing_hash');
    expect(code(() => validateInitData(`auth_date=${now}&hash=zzz`, TOKEN, opts))).toBe('missing_hash');
    expect(code(() => validateInitData('', TOKEN, opts))).toBe('empty');
  });
  it('отклоняет просроченные данные', () => {
    expect(code(() => validateInitData(mk({}, now - 7200), TOKEN, opts))).toBe('expired');
  });
  it('отклоняет auth_date из будущего', () => {
    expect(code(() => validateInitData(mk({}, now + 3600), TOKEN, opts))).toBe('bad_auth_date');
  });
  it('отклоняет некорректного пользователя', () => {
    const bad = signInitData({ auth_date: String(now), user: '{"id":"x"}' }, TOKEN);
    expect(code(() => validateInitData(bad, TOKEN, opts))).toBe('bad_user');
  });
});
