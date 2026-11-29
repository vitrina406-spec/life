import { detectLang, type Lang } from '@life/i18n';

/** Тексты бота. Короткие, поэтому живут здесь, а не в общем словаре приложения. */
const TEXT: Record<Lang, { start: (name: string) => string; open: string; help: string; unknown: string }> = {
  ru: { start: (n) => `Привет${n ? `, ${n}` : ''}! LIFE — задачи, деньги и заметки в одном месте. Откройте приложение кнопкой ниже.`, open: 'Открыть LIFE', help: 'Команды:\n/start — приветствие\n/app — открыть приложение\n/help — помощь', unknown: 'Я пока понимаю только команды. Откройте приложение: /app' },
  en: { start: (n) => `Hi${n ? `, ${n}` : ''}! LIFE keeps your tasks, money and notes in one place. Open the app with the button below.`, open: 'Open LIFE', help: 'Commands:\n/start — welcome\n/app — open the app\n/help — help', unknown: 'I only understand commands for now. Open the app: /app' },
  de: { start: (n) => `Hallo${n ? `, ${n}` : ''}! LIFE vereint Aufgaben, Finanzen und Notizen. Öffne die App mit dem Button unten.`, open: 'LIFE öffnen', help: 'Befehle:\n/start — Begrüßung\n/app — App öffnen\n/help — Hilfe', unknown: 'Ich verstehe vorerst nur Befehle. App öffnen: /app' },
  uk: { start: (n) => `Привіт${n ? `, ${n}` : ''}! LIFE — завдання, гроші та нотатки в одному місці. Відкрийте застосунок кнопкою нижче.`, open: 'Відкрити LIFE', help: 'Команди:\n/start — привітання\n/app — відкрити застосунок\n/help — допомога', unknown: 'Поки що я розумію лише команди. Відкрийте застосунок: /app' },
};
export const botText = (languageCode: string | undefined) => TEXT[detectLang(languageCode)];

/** Адрес Mini App: только https (требование Telegram), необязательный start_param для deep link. */
export function miniAppUrl(base: string, startParam?: string): string {
  const u = new URL(base);
  if (u.protocol !== 'https:') throw new Error('WEBAPP_URL должен начинаться с https://');
  if (startParam && /^[A-Za-z0-9_-]{1,64}$/.test(startParam)) u.searchParams.set('startapp', startParam);
  return u.toString();
}
