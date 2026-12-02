import { detectLang, type Lang } from '@life/i18n';

/** Тексты бота. Короткие, поэтому живут здесь, а не в общем словаре приложения. */
const TEXT: Record<Lang, { start: (name: string) => string; open: string; help: string; unknown: string }> = {
  ru: { start: (n) => `Привет${n ? `, ${n}` : ''}! LIFE — задачи, деньги и заметки в одном месте. Откройте приложение кнопкой ниже.`, open: 'Открыть LIFE', help: 'Просто отправьте голосовое или текст, например: «Напомни завтра в 15:00 позвонить клиенту» или «Потратил 45 евро на продукты». Я определю, что это, и спрошу подтверждение.\n\n/start — приветствие\n/app — открыть приложение\n/help — помощь', unknown: 'Отправьте голосовое или текстовое сообщение, и я запишу его в LIFE. Приложение: /app' },
  en: { start: (n) => `Hi${n ? `, ${n}` : ''}! LIFE keeps your tasks, money and notes in one place. Open the app with the button below.`, open: 'Open LIFE', help: 'Just send a voice or text message, e.g. "Remind me tomorrow at 3pm to call the client" or "Spent 45 euros on groceries". I will work out what it is and ask you to confirm.\n\n/start — welcome\n/app — open the app\n/help — help', unknown: 'Send me a voice or text message and I will save it to LIFE. App: /app' },
  de: { start: (n) => `Hallo${n ? `, ${n}` : ''}! LIFE vereint Aufgaben, Finanzen und Notizen. Öffne die App mit dem Button unten.`, open: 'LIFE öffnen', help: 'Sende einfach eine Sprach- oder Textnachricht, z. B. „Erinnere mich morgen um 15 Uhr, den Kunden anzurufen“ oder „45 Euro für Lebensmittel ausgegeben“. Ich erkenne, worum es geht, und frage nach.\n\n/start — Begrüßung\n/app — App öffnen\n/help — Hilfe', unknown: 'Sende mir eine Sprach- oder Textnachricht, ich speichere sie in LIFE. App: /app' },
  uk: { start: (n) => `Привіт${n ? `, ${n}` : ''}! LIFE — завдання, гроші та нотатки в одному місці. Відкрийте застосунок кнопкою нижче.`, open: 'Відкрити LIFE', help: 'Просто надішліть голосове або текст, наприклад: «Нагадай завтра о 15:00 подзвонити клієнту» або «Витратив 45 євро на продукти». Я визначу, що це, і попрошу підтвердження.\n\n/start — привітання\n/app — відкрити застосунок\n/help — допомога', unknown: 'Надішліть голосове або текстове повідомлення, і я запишу його в LIFE. Застосунок: /app' },
};
export const botText = (languageCode: string | undefined) => TEXT[detectLang(languageCode)];

/** Адрес Mini App: только https (требование Telegram), необязательный start_param для deep link. */
export function miniAppUrl(base: string, startParam?: string): string {
  const u = new URL(base);
  if (u.protocol !== 'https:') throw new Error('WEBAPP_URL должен начинаться с https://');
  if (startParam && /^[A-Za-z0-9_-]{1,64}$/.test(startParam)) u.searchParams.set('startapp', startParam);
  return u.toString();
}
