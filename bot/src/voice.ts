import { InlineKeyboard } from 'grammy';
import { LOCALES, detectLang, type Lang } from '@life/i18n';
import { ApiError, type ConfirmResult, type Kind, type ParseResult } from './api';

const KINDS: Kind[] = ['task', 'note', 'expense', 'income'];
const SHORT: Record<Kind, string> = { task: 't', note: 'n', expense: 'e', income: 'i' };
const FROM_SHORT: Record<string, Kind> = { t: 'task', n: 'note', e: 'expense', i: 'income' };

interface VoiceText {
  kind: Record<Kind, string>; ask: string; save: string; cancel: string; saved: string; cancelled: string; heard: string;
  due: string; category: string; unclear: string; expired: string; limit: string; disabled: string; failed: string; tooLong: string; noFile: string;
}
const T: Record<Lang, VoiceText> = {
  ru: { kind: { task: 'Задача', note: 'Заметка', expense: 'Расход', income: 'Доход' }, ask: 'Записать?', save: '✅ Записать', cancel: '❌ Отмена', saved: 'Записано', cancelled: 'Отменено', heard: 'Услышал', due: 'Срок', category: 'Категория',
    unclear: 'Не понял, что записать. Скажите или напишите, например: «Напомни завтра в 15:00 позвонить клиенту» или «Потратил 45 евро на продукты».', expired: 'Это предложение устарело. Отправьте сообщение ещё раз.', limit: 'На сегодня лимит голосовых и сообщений исчерпан. Попробуйте завтра.', disabled: 'Голосовой ввод пока не настроен.', failed: 'Не получилось обработать сообщение. Попробуйте ещё раз чуть позже.', tooLong: 'Голосовое слишком длинное (до 2 минут).', noFile: 'Не удалось скачать голосовое. Отправьте ещё раз.' },
  en: { kind: { task: 'Task', note: 'Note', expense: 'Expense', income: 'Income' }, ask: 'Save this?', save: '✅ Save', cancel: '❌ Cancel', saved: 'Saved', cancelled: 'Cancelled', heard: 'Heard', due: 'Due', category: 'Category',
    unclear: 'I could not tell what to save. Say or type something like: "Remind me tomorrow at 3pm to call the client" or "Spent 45 euros on groceries".', expired: 'This suggestion has expired. Please send the message again.', limit: 'Daily limit of voice and text messages is reached. Try again tomorrow.', disabled: 'Voice input is not set up yet.', failed: 'Could not process the message. Please try again a bit later.', tooLong: 'The voice message is too long (up to 2 minutes).', noFile: 'Could not download the voice message. Please send it again.' },
  de: { kind: { task: 'Aufgabe', note: 'Notiz', expense: 'Ausgabe', income: 'Einnahme' }, ask: 'Speichern?', save: '✅ Speichern', cancel: '❌ Abbrechen', saved: 'Gespeichert', cancelled: 'Abgebrochen', heard: 'Verstanden', due: 'Fällig', category: 'Kategorie',
    unclear: 'Ich habe nicht verstanden, was ich speichern soll. Sag oder schreib z. B.: „Erinnere mich morgen um 15 Uhr, den Kunden anzurufen“ oder „45 Euro für Lebensmittel ausgegeben“.', expired: 'Dieser Vorschlag ist abgelaufen. Bitte sende die Nachricht erneut.', limit: 'Das Tageslimit für Sprach- und Textnachrichten ist erreicht. Versuche es morgen wieder.', disabled: 'Spracheingabe ist noch nicht eingerichtet.', failed: 'Die Nachricht konnte nicht verarbeitet werden. Bitte versuche es später erneut.', tooLong: 'Die Sprachnachricht ist zu lang (maximal 2 Minuten).', noFile: 'Die Sprachnachricht konnte nicht geladen werden. Bitte erneut senden.' },
  uk: { kind: { task: 'Завдання', note: 'Нотатка', expense: 'Витрата', income: 'Дохід' }, ask: 'Записати?', save: '✅ Записати', cancel: '❌ Скасувати', saved: 'Записано', cancelled: 'Скасовано', heard: 'Почув', due: 'Термін', category: 'Категорія',
    unclear: 'Не зрозумів, що записати. Скажіть або напишіть, наприклад: «Нагадай завтра о 15:00 подзвонити клієнту» або «Витратив 45 євро на продукти».', expired: 'Ця пропозиція застаріла. Надішліть повідомлення ще раз.', limit: 'Ліміт голосових і повідомлень на сьогодні вичерпано. Спробуйте завтра.', disabled: 'Голосовий ввід ще не налаштовано.', failed: 'Не вдалося обробити повідомлення. Спробуйте ще раз трохи згодом.', tooLong: 'Голосове занадто довге (до 2 хвилин).', noFile: 'Не вдалося завантажити голосове. Надішліть ще раз.' },
};
export const voiceText = (code: string | undefined | null) => T[detectLang(code)];

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const clipText = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function formatAmount(amount: string, currency: string, lang: Lang): string {
  try { return new Intl.NumberFormat(LOCALES[lang], { style: 'currency', currency }).format(Number(amount)); }
  catch { return `${amount} ${currency}`; }
}
export function formatWhen(iso: string, tz: string, lang: Lang): string {
  try { return new Intl.DateTimeFormat(LOCALES[lang], { timeZone: tz, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)); }
  catch { return iso; }
}

/** Текст предложения. Расшифровка показывается только для голосовых. */
export function proposalMessage(r: ParseResult, showTranscript: boolean): string {
  const lang = detectLang(r.lang);
  const t = T[lang];
  const p = r.proposal;
  if (!p) return t.unclear;
  const lines: string[] = [];
  if (showTranscript && r.transcript) lines.push(`🎤 <i>${esc(clipText(r.transcript, 300))}</i>`, '');
  const icon = { task: '✅', note: '📝', expense: '💸', income: '💰' }[p.kind];
  lines.push(`${icon} <b>${t.kind[p.kind]}</b>`);
  if (p.kind === 'note') {
    lines.push(`<b>${esc(clipText(p.title, 100))}</b>`);
    if (p.body && p.body !== p.title) lines.push(esc(clipText(p.body, 600)));
  } else lines.push(`<b>${esc(clipText(p.title, 200))}</b>`);
  if (p.kind === 'task') {
    if (p.dueAt) lines.push(`${t.due}: ${formatWhen(p.dueAt, r.timezone, lang)}`);
    if (p.body) lines.push(esc(clipText(p.body, 300)));
  }
  if ((p.kind === 'expense' || p.kind === 'income') && p.amount) {
    lines.push(formatAmount(p.amount, p.currency ?? r.defaultCurrency, lang));
    if (p.categoryName) lines.push(`${t.category}: ${esc(p.categoryName)}`);
    if (p.merchant) lines.push(esc(p.merchant));
    if (p.occurredAt) lines.push(formatWhen(p.occurredAt, r.timezone, lang));
  }
  lines.push('', t.ask);
  return lines.join('\n');
}

export function proposalKeyboard(r: ParseResult): InlineKeyboard {
  const lang = detectLang(r.lang);
  const t = T[lang];
  const kb = new InlineKeyboard().text(t.save, `ok:${r.id}`).text(t.cancel, `no:${r.id}`).row();
  for (const k of KINDS) if (k !== r.proposal?.kind) kb.text(`→ ${t.kind[k]}`, `k:${SHORT[k]}:${r.id}`);
  return kb;
}

export function savedMessage(c: ConfirmResult): string {
  const lang = detectLang(c.lang);
  const t = T[lang];
  const icon = { task: '✅', note: '📝', expense: '💸', income: '💰' }[c.kind];
  const lines = [`${icon} ${t.saved}: <b>${esc(clipText(c.title, 200))}</b>`];
  if (c.amount && c.currency) lines.push(formatAmount(c.amount, c.currency, lang) + (c.accountName ? ` · ${esc(c.accountName)}` : ''));
  return lines.join('\n');
}

/** Callback-данные кнопок: "ok:<id>", "no:<id>", "k:<t|n|e|i>:<id>". Возвращает null для чужих/битых данных. */
export type CallbackAction = { type: 'ok'; id: string } | { type: 'no'; id: string } | { type: 'retype'; id: string; kind: Kind };
export function parseCallback(data: string): CallbackAction | null {
  let m = /^(ok|no):([a-f0-9]{12})$/.exec(data);
  if (m) return m[1] === 'ok' ? { type: 'ok', id: m[2]! } : { type: 'no', id: m[2]! };
  m = /^k:([tnei]):([a-f0-9]{12})$/.exec(data);
  if (m) return { type: 'retype', id: m[2]!, kind: FROM_SHORT[m[1]!]! };
  return null;
}

/** Понятное пользователю сообщение для ошибки API. */
export function errorMessage(e: unknown, languageCode: string | undefined): string {
  const t = voiceText(languageCode);
  if (e instanceof ApiError) {
    if (e.code === 'expired') return t.expired;
    if (e.code === 'daily_limit') return t.limit;
    if (e.code === 'ai_disabled' || e.code === 'bot_api_disabled') return t.disabled;
  }
  return t.failed;
}
