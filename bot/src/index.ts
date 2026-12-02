import { Bot, InlineKeyboard, type Context } from 'grammy';
import { botText, miniAppUrl } from './messages';
import { ApiError, createApi, type Api, type ParseResult } from './api';
import { errorMessage, esc, clipText, parseCallback, proposalKeyboard, proposalMessage, savedMessage, voiceText } from './voice';

const token = process.env.BOT_TOKEN;
const webapp = process.env.WEBAPP_URL;
if (!token || !webapp) { console.error('Нужны переменные окружения BOT_TOKEN и WEBAPP_URL (https)'); process.exit(1); }

// Голосовой и текстовый ввод работает, только если заданы адрес API и общий секрет (см. README).
const apiUrl = process.env.API_URL;
const apiSecret = process.env.BOT_API_SECRET;
const api: Api | null = apiUrl && apiSecret ? createApi(apiUrl, apiSecret) : null;
if (!api) console.warn('API_URL или BOT_API_SECRET не заданы: голосовой ввод выключен');

const MAX_VOICE_SECONDS = 120;
const MAX_VOICE_BYTES = 2_000_000;

const bot = new Bot(token);
const keyboard = (code: string | undefined, param?: string) => new InlineKeyboard().webApp(botText(code).open, miniAppUrl(webapp, param));
const logErr = (where: string, e: unknown) => console.error(`${where}:`, e instanceof ApiError ? e.message : e instanceof Error ? e.name : 'unknown'); // токен и тексты пользователей не логируем

bot.command('start', (ctx) => ctx.reply(botText(ctx.from?.language_code).start(ctx.from?.first_name ?? ''), { reply_markup: keyboard(ctx.from?.language_code, ctx.match || undefined) }));
bot.command('app', (ctx) => ctx.reply(botText(ctx.from?.language_code).open, { reply_markup: keyboard(ctx.from?.language_code) }));
bot.command('help', (ctx) => ctx.reply(botText(ctx.from?.language_code).help));

const sender = (ctx: Context) => ({ telegramId: ctx.from!.id, firstName: ctx.from?.first_name, languageCode: ctx.from?.language_code });

async function present(ctx: Context, r: ParseResult, isVoice: boolean) {
  if (r.status !== 'ok' || !r.id || !r.proposal) {
    const t = voiceText(r.lang);
    const heard = isVoice && r.transcript ? `🎤 <i>${esc(clipText(r.transcript, 300))}</i>\n\n` : '';
    await ctx.reply(heard + esc(t.unclear), { parse_mode: 'HTML' });
    return;
  }
  await ctx.reply(proposalMessage(r, isVoice), { parse_mode: 'HTML', reply_markup: proposalKeyboard(r) });
}

bot.on('message:voice', async (ctx) => {
  const lc = ctx.from?.language_code;
  const t = voiceText(lc);
  if (!api) return void (await ctx.reply(t.disabled));
  const v = ctx.message.voice;
  if (v.duration > MAX_VOICE_SECONDS || (v.file_size ?? 0) > MAX_VOICE_BYTES) return void (await ctx.reply(t.tooLong));
  await ctx.replyWithChatAction('typing').catch(() => undefined);
  try {
    const file = await ctx.getFile();
    if (!file.file_path) return void (await ctx.reply(t.noFile));
    const dl = await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`, { signal: AbortSignal.timeout(30_000) });
    if (!dl.ok) return void (await ctx.reply(t.noFile));
    const audio = Buffer.from(await dl.arrayBuffer());
    await present(ctx, await api.parseVoice(sender(ctx), audio, v.mime_type ?? 'audio/ogg'), true);
  } catch (e) { logErr('voice error', e); await ctx.reply(errorMessage(e, lc)); }
});

bot.on('message:text', async (ctx) => {
  const lc = ctx.from?.language_code;
  if (ctx.message.text.startsWith('/')) return void (await ctx.reply(botText(lc).help)); // неизвестная команда
  if (!api) return void (await ctx.reply(voiceText(lc).disabled));
  await ctx.replyWithChatAction('typing').catch(() => undefined);
  try { await present(ctx, await api.parseText(sender(ctx), ctx.message.text.slice(0, 2000)), false); }
  catch (e) { logErr('text error', e); await ctx.reply(errorMessage(e, lc)); }
});

bot.on('callback_query:data', async (ctx) => {
  await ctx.answerCallbackQuery().catch(() => undefined);
  const a = parseCallback(ctx.callbackQuery.data);
  if (!a || !api) return;
  const lc = ctx.from.language_code;
  const uid = ctx.from.id;
  try {
    if (a.type === 'ok') {
      await ctx.editMessageText(savedMessage(await api.confirm(uid, a.id)), { parse_mode: 'HTML' });
    } else if (a.type === 'no') {
      await api.cancel(uid, a.id);
      await ctx.editMessageText(`❌ ${voiceText(lc).cancelled}`);
    } else {
      const r = await api.retype(uid, a.id, a.kind);
      if (r.status !== 'ok' || !r.id || !r.proposal) await ctx.editMessageText(voiceText(r.lang).unclear);
      else await ctx.editMessageText(proposalMessage(r, true), { parse_mode: 'HTML', reply_markup: proposalKeyboard(r) });
    }
  } catch (e) {
    logErr('callback error', e);
    await ctx.editMessageText(errorMessage(e, lc)).catch(() => undefined); // без reply_markup: кнопки убираются
  }
});

bot.on('message', (ctx) => ctx.reply(botText(ctx.from?.language_code).unknown));
bot.catch((e) => console.error('bot error:', e.error instanceof Error ? e.error.message : e.error));

void bot.start({ onStart: (me) => console.log(`LIFE bot @${me.username} запущен (long polling)${api ? ', голосовой ввод включён' : ''}`) });
