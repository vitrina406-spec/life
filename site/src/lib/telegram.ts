/** Тонкая типизированная обёртка над официальным telegram-web-app.js. */
interface TgInsets { top: number; bottom: number; left: number; right: number }
interface TgWebApp {
  initData: string;
  initDataUnsafe: { user?: { id: number; first_name: string; username?: string; language_code?: string; photo_url?: string }; start_param?: string };
  colorScheme: 'light' | 'dark';
  isVersionAtLeast(v: string): boolean;
  ready(): void; expand(): void; close(): void;
  setHeaderColor?(c: string): void; setBackgroundColor?(c: string): void; setBottomBarColor?(c: string): void;
  disableVerticalSwipes?(): void;
  safeAreaInset?: TgInsets; contentSafeAreaInset?: TgInsets;
  onEvent(e: string, cb: () => void): void; offEvent(e: string, cb: () => void): void;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  HapticFeedback?: { impactOccurred(s: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void; notificationOccurred(t: 'error' | 'success' | 'warning'): void; selectionChanged(): void };
  openTelegramLink?(url: string): void;
}
declare global { interface Window { Telegram?: { WebApp?: TgWebApp } } }

export const tg: TgWebApp | null = typeof window !== 'undefined' ? (window.Telegram?.WebApp ?? null) : null;
export const inTelegram = !!tg && !!tg.initData;

export function haptic(kind: 'tap' | 'select' | 'success' | 'warning' | 'error' = 'tap') {
  try {
    const h = tg?.HapticFeedback; if (!h) return;
    if (kind === 'tap') h.impactOccurred('light'); else if (kind === 'select') h.selectionChanged(); else h.notificationOccurred(kind);
  } catch { /* старые клиенты */ }
}

const COLORS = { dark: '#101512', light: '#f3f6f3' };
export function applyScheme(scheme: 'light' | 'dark') {
  document.documentElement.dataset.scheme = scheme;
  try { tg?.setHeaderColor?.(COLORS[scheme]); tg?.setBackgroundColor?.(COLORS[scheme]); tg?.setBottomBarColor?.(COLORS[scheme]); } catch { /* ignore */ }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', COLORS[scheme]);
}
export function systemScheme(): 'light' | 'dark' {
  if (tg) return tg.colorScheme;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
function applyInsets() {
  const s = document.documentElement.style;
  const top = (tg?.safeAreaInset?.top ?? 0) + (tg?.contentSafeAreaInset?.top ?? 0);
  s.setProperty('--safe-top', `${top}px`);
  s.setProperty('--safe-bottom', `${tg?.safeAreaInset?.bottom ?? 0}px`);
}
export function initTelegram(onSchemeChange: () => void) {
  if (!tg) return;
  try { tg.ready(); tg.expand(); tg.disableVerticalSwipes?.(); } catch { /* ignore */ }
  applyInsets();
  for (const e of ['safeAreaChanged', 'contentSafeAreaChanged', 'viewportChanged']) tg.onEvent(e, applyInsets);
  tg.onEvent('themeChanged', onSchemeChange);
}
