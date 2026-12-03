import { describe, expect, it } from 'vitest';
import { ApiError, createApi, type ParseResult } from './api';
import { errorMessage, esc, parseCallback, proposalKeyboard, proposalMessage } from './voice';

const task: ParseResult = {
  status: 'ok', id: 'abcdef012345', lang: 'ru', timezone: 'Europe/Berlin', defaultCurrency: 'EUR', transcript: 'позвонить <клиенту>',
  proposal: { kind: 'task', title: 'Позвонить клиенту', body: null, dueAt: '2026-12-02T14:00:00.000Z', priority: 0, amount: null, currency: null, categoryName: null, merchant: null, occurredAt: null },
};

describe('сообщения бота', () => {
  it('экранирует пользовательский текст для HTML', () => {
    expect(esc('<b>&')).toBe('&lt;b&gt;&amp;');
    expect(proposalMessage(task, true)).toContain('&lt;клиенту&gt;');
  });
  it('показывает срок в поясе пользователя', () => { expect(proposalMessage(task, false)).toContain('15:00'); });
  it('кнопки: записать, отмена и смена типа на остальные три', () => {
    const rows = proposalKeyboard(task).inline_keyboard as unknown as { callback_data: string }[][];
    expect(rows[0]!.map((b) => b.callback_data)).toEqual(['ok:abcdef012345', 'no:abcdef012345']);
    expect(rows[1]!.map((b) => b.callback_data)).toEqual(['k:n:abcdef012345', 'k:e:abcdef012345', 'k:i:abcdef012345']);
  });
  it('разбирает только свои callback-данные', () => {
    expect(parseCallback('ok:abcdef012345')).toEqual({ type: 'ok', id: 'abcdef012345' });
    expect(parseCallback('k:e:abcdef012345')).toEqual({ type: 'retype', id: 'abcdef012345', kind: 'expense' });
    expect(parseCallback('k:x:abcdef012345')).toBeNull();
    expect(parseCallback('ok:zzz')).toBeNull();
  });
  it('ошибки API превращаются в понятный текст на языке пользователя', () => {
    expect(errorMessage(new ApiError(404, 'expired'), 'en')).toContain('expired');
    expect(errorMessage(new ApiError(429, 'daily_limit'), 'uk')).toContain('Ліміт');
    expect(errorMessage(new Error('x'), 'ru')).toContain('Не получилось');
  });
});

describe('клиент API', () => {
  it('передаёт секрет в заголовке и превращает ошибки в ApiError', async () => {
    const calls: { url: string; secret: string }[] = [];
    const fake = (async (url: string, init: { headers: Record<string, string> }) => {
      calls.push({ url, secret: init.headers['x-bot-secret']! });
      return url.endsWith('confirm') ? { ok: false, status: 404, json: async () => ({ error: 'expired' }) } : { ok: true, status: 200, json: async () => ({ status: 'ok' }) };
    }) as unknown as typeof fetch;
    const api = createApi('https://x.up.railway.app/', 'secret', fake);
    await api.parseText({ telegramId: 1 }, 'hi');
    await expect(api.confirm(1, 'abcdef012345')).rejects.toMatchObject({ status: 404, code: 'expired' });
    expect(calls[0]).toEqual({ url: 'https://x.up.railway.app/api/bot/parse', secret: 'secret' });
  });
});
