import { Bot, InlineKeyboard } from 'grammy';
import { botText, miniAppUrl } from './messages';

const token = process.env.BOT_TOKEN;
const webapp = process.env.WEBAPP_URL;
if (!token || !webapp) { console.error('Нужны переменные окружения BOT_TOKEN и WEBAPP_URL (https)'); process.exit(1); }

const bot = new Bot(token);
const keyboard = (code: string | undefined, param?: string) => new InlineKeyboard().webApp(botText(code).open, miniAppUrl(webapp, param));

bot.command('start', (ctx) => ctx.reply(botText(ctx.from?.language_code).start(ctx.from?.first_name ?? ''), { reply_markup: keyboard(ctx.from?.language_code, ctx.match || undefined) }));
bot.command('app', (ctx) => ctx.reply(botText(ctx.from?.language_code).open, { reply_markup: keyboard(ctx.from?.language_code) }));
bot.command('help', (ctx) => ctx.reply(botText(ctx.from?.language_code).help));
bot.on('message', (ctx) => ctx.reply(botText(ctx.from?.language_code).unknown));
bot.catch((e) => console.error('bot error:', e.error instanceof Error ? e.error.message : e.error)); // токен и тексты пользователей не логируем

void bot.start({ onStart: (me) => console.log(`LIFE bot @${me.username} запущен (long polling)`) });
