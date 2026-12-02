/** Клиент к API LIFE. Бот не знает ключей ИИ: он только передаёт сообщение и получает предложение. */
export type Kind = 'task' | 'note' | 'expense' | 'income';
export interface Proposal {
  kind: Kind; title: string; body: string | null; dueAt: string | null; priority: number;
  amount: string | null; currency: string | null; categoryName: string | null; merchant: string | null; occurredAt: string | null;
}
export interface ParseResult {
  status: 'ok' | 'unclear'; id?: string; lang: string; timezone: string; defaultCurrency: string; transcript: string; proposal?: Proposal;
}
export interface ConfirmResult { kind: Kind; title: string; lang: string; amount?: string; currency?: string; accountName?: string }

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) { super(`api_${status}_${code}`); }
}

export interface Sender { telegramId: number; firstName?: string; languageCode?: string }

export function createApi(baseUrl: string, secret: string, fetchFn: typeof fetch = fetch) {
  const base = baseUrl.replace(/\/+$/, '');
  async function call<T>(path: string, body: object): Promise<T> {
    let res: Response;
    try {
      res = await fetchFn(`${base}/api/bot/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-bot-secret': secret }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000),
      });
    } catch { throw new ApiError(0, 'network'); }
    if (!res.ok) {
      let code = 'error';
      try { const j = (await res.json()) as { error?: unknown }; if (typeof j.error === 'string') code = j.error; } catch { /* тело не JSON */ }
      throw new ApiError(res.status, code);
    }
    return (await res.json()) as T;
  }
  return {
    parseText: (s: Sender, text: string) => call<ParseResult>('parse', { ...s, text }),
    parseVoice: (s: Sender, audio: Buffer, mime: string) => call<ParseResult>('parse', { ...s, audioBase64: audio.toString('base64'), audioMime: mime }),
    retype: (telegramId: number, id: string, kind: Kind) => call<ParseResult>('retype', { telegramId, id, kind }),
    confirm: (telegramId: number, id: string) => call<ConfirmResult>('confirm', { telegramId, id }),
    cancel: (telegramId: number, id: string) => call<{ ok: true }>('cancel', { telegramId, id }),
  };
}
export type Api = ReturnType<typeof createApi>;
