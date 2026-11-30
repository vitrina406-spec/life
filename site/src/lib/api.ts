import { inTelegram, tg } from './telegram';

let token: string | null = null; // токен только в памяти, не в localStorage
let loginPromise: Promise<void> | null = null;

export class ApiError extends Error {
  constructor(public status: number, public code: string, public body?: unknown) { super(code); }
}

async function rawFetch(path: string, init: RequestInit = {}, withAuth = true): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (withAuth && token) headers.set('Authorization', `Bearer ${token}`);
  return fetch('/api' + path, { ...init, headers });
}

export async function login(): Promise<void> {
  if (loginPromise) return loginPromise;
  loginPromise = (async () => {
    let res: Response;
    if (inTelegram && tg) {
      res = await rawFetch('/auth/telegram', { method: 'POST', body: JSON.stringify({ initData: tg.initData }) }, false);
    } else if (import.meta.env.DEV) {
      // только локальная разработка в обычном браузере; в production-сборке эта ветка вырезается
      const id = Number(new URLSearchParams(location.search).get('dev_user') ?? import.meta.env.VITE_DEV_TELEGRAM_ID ?? 1001);
      res = await rawFetch('/auth/dev', { method: 'POST', body: JSON.stringify({ telegramId: id, firstName: 'Dev', languageCode: navigator.language }) }, false);
    } else {
      throw new ApiError(401, 'unauthorized');
    }
    if (!res.ok) throw new ApiError(res.status, 'unauthorized');
    token = ((await res.json()) as { token: string }).token;
  })().finally(() => { loginPromise = null; });
  return loginPromise;
}
export const clearSession = () => { token = null; };

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!token) await login();
  let res = await rawFetch(path, init);
  if (res.status === 401) { token = null; await login(); res = await rawFetch(path, init); }
  if (!res.ok) {
    let body: { error?: string } | undefined;
    try { body = await res.json(); } catch { /* пустое тело */ }
    throw new ApiError(res.status, body?.error ?? 'generic', body);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
export const post = <T>(p: string, b: unknown) => api<T>(p, { method: 'POST', body: JSON.stringify(b) });
export const patch = <T>(p: string, b: unknown) => api<T>(p, { method: 'PATCH', body: JSON.stringify(b) });
export const del = (p: string) => api<void>(p, { method: 'DELETE' });
