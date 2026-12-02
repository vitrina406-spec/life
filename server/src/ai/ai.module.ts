import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  BadGatewayException, Body, CanActivate, Controller, ExecutionContext, HttpCode, Inject, Injectable, Module, NotFoundException,
  PayloadTooLargeException, Post, ServiceUnavailableException, UnauthorizedException, UseGuards, HttpException, HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { asc, categories, eq, type Db } from '@life/database';
import { localDateString } from '@life/types';
import { CONFIG, type AppConfig } from '../config';
import { DB } from '../db/db.module';
import { ZodPipe } from '../common/zod.pipe';
import { loadSettings } from '../common/settings';
import type { AuthUser } from '../common/auth';
import { AuthModule, AuthService } from '../auth/auth.module';
import { TasksModule, TasksService } from '../tasks/tasks.module';
import { NotesModule, NotesService } from '../notes/notes.module';
import { FinanceModule, FinanceService } from '../finance/finance.module';
import { AiError, OpenAiProvider, isSupportedAudioMime, type AiProvider } from './openai';
import { KINDS, LLM_JSON_SCHEMA, buildSystemPrompt, resolveProposal, type CategoryRef, type Kind, type Proposal } from './parse';

export const AI_PROVIDER = Symbol('AI_PROVIDER');
const PENDING_TTL_MS = 15 * 60_000;
const MAX_PENDING = 5000;
const MAX_AUDIO_BYTES = 2_000_000;
const CASH_NAME: Record<string, string> = { ru: 'Наличные', uk: 'Готівка', de: 'Bargeld', en: 'Cash' };

interface Pending { telegramId: number; userId: string; transcript: string; proposal: Proposal; expiresAt: number }

export interface ParseResult {
  status: 'ok' | 'unclear';
  id?: string;
  lang: string;
  timezone: string;
  defaultCurrency: string;
  transcript: string;
  proposal?: Proposal;
}
export interface ConfirmResult { kind: Kind; title: string; lang: string; amount?: string; currency?: string; accountName?: string }

const tgBase = { telegramId: z.number().int().positive() };
export const parseBodySchema = z.object({
  ...tgBase,
  firstName: z.string().max(64).optional(),
  languageCode: z.string().max(12).optional(),
  text: z.string().trim().min(1).max(2000).optional(),
  audioBase64: z.string().min(1).max(3_000_000).optional(),
  audioMime: z.string().max(40).optional(),
}).refine((b) => Boolean(b.text) !== Boolean(b.audioBase64), { message: 'send_text_or_audio' });
const retypeSchema = z.object({ ...tgBase, id: z.string().regex(/^[a-f0-9]{12}$/), kind: z.enum(KINDS) });
const refSchema = z.object({ ...tgBase, id: z.string().regex(/^[a-f0-9]{12}$/) });
type ParseBody = z.infer<typeof parseBodySchema>;
type RetypeBody = z.infer<typeof retypeSchema>;
type RefBody = z.infer<typeof refSchema>;

@Injectable()
export class BotGuard implements CanActivate {
  constructor(@Inject(CONFIG) private readonly cfg: AppConfig) {}
  canActivate(ctx: ExecutionContext): boolean {
    const secret = this.cfg.BOT_API_SECRET;
    if (!secret) throw new ServiceUnavailableException({ error: 'bot_api_disabled' });
    const h = ctx.switchToHttp().getRequest<Request>().headers['x-bot-secret'];
    const given = Buffer.from(typeof h === 'string' ? h : '');
    const expected = Buffer.from(secret);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new UnauthorizedException({ error: 'unauthorized' });
    return true;
  }
}

@Injectable()
export class AiService {
  /** Предложения, ожидающие подтверждения. Хранятся в памяти: после перезапуска сервиса просто просим повторить. */
  private readonly pending = new Map<string, Pending>();
  private readonly usage = new Map<string, { day: string; count: number }>();

  constructor(
    @Inject(CONFIG) private readonly cfg: AppConfig,
    @Inject(DB) private readonly db: Db,
    @Inject(AI_PROVIDER) private readonly provider: AiProvider | null,
    private readonly auth: AuthService,
    private readonly tasks: TasksService,
    private readonly notes: NotesService,
    private readonly finance: FinanceService,
  ) {}

  private purge() {
    const now = Date.now();
    for (const [k, v] of this.pending) if (v.expiresAt < now) this.pending.delete(k);
    while (this.pending.size > MAX_PENDING) { const first = this.pending.keys().next().value; if (first === undefined) break; this.pending.delete(first); }
  }

  private take(telegramId: number, id: string, remove: boolean): Pending {
    this.purge();
    const p = this.pending.get(id);
    if (!p || p.telegramId !== telegramId) throw new NotFoundException({ error: 'expired' }); // чужие id не раскрываем
    if (remove) this.pending.delete(id);
    return p;
  }

  private checkLimit(userId: string) {
    const day = new Date().toISOString().slice(0, 10);
    const u = this.usage.get(userId);
    if (!u || u.day !== day) { this.usage.set(userId, { day, count: 1 }); return; }
    if (u.count >= this.cfg.AI_DAILY_LIMIT) throw new HttpException({ error: 'daily_limit' }, HttpStatus.TOO_MANY_REQUESTS);
    u.count += 1;
  }

  private async analyze(userId: string, transcript: string, forced?: Kind, countUsage = true) {
    if (!this.provider) throw new ServiceUnavailableException({ error: 'ai_disabled' });
    const s = await loadSettings(this.db, userId);
    const rows = await this.db.select().from(categories).where(eq(categories.userId, userId)).orderBy(asc(categories.name));
    const cats: CategoryRef[] = rows.map((c) => ({ id: c.id, name: c.name, kind: c.kind }));
    const now = new Date();
    const hm = new Intl.DateTimeFormat('en-GB', { timeZone: s.timezone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).format(now);
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone: s.timezone, weekday: 'long' }).format(now);
    const system = buildSystemPrompt({
      nowLocal: `${localDateString(now, s.timezone)} ${hm}`, weekday, timezone: s.timezone, currency: s.currency,
      expenseCategories: cats.filter((c) => c.kind === 'expense').map((c) => c.name),
      incomeCategories: cats.filter((c) => c.kind === 'income').map((c) => c.name),
    }, forced);
    if (countUsage) this.checkLimit(userId);
    let raw: unknown;
    try { raw = await this.provider.structured(system, transcript, 'life_input', LLM_JSON_SCHEMA); }
    catch (e) {
      if (e instanceof AiError) throw new BadGatewayException({ error: 'ai_unavailable', reason: e.message });
      throw e;
    }
    return { settings: s, proposal: resolveProposal(raw, transcript, s.timezone, s.currency, cats, forced) };
  }

  private store(telegramId: number, userId: string, transcript: string, proposal: Proposal): string {
    this.purge();
    const id = randomBytes(6).toString('hex');
    this.pending.set(id, { telegramId, userId, transcript, proposal, expiresAt: Date.now() + PENDING_TTL_MS });
    return id;
  }

  async parse(b: ParseBody): Promise<ParseResult> {
    if (!this.provider) throw new ServiceUnavailableException({ error: 'ai_disabled' });
    const user = await this.auth.ensureUser({ id: b.telegramId, first_name: b.firstName?.trim() || 'User', language_code: b.languageCode });
    let transcript = b.text ?? '';
    if (b.audioBase64) {
      const mime = (b.audioMime ?? 'audio/ogg').toLowerCase();
      if (!isSupportedAudioMime(mime)) throw new HttpException({ error: 'unsupported_audio' }, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
      const audio = Buffer.from(b.audioBase64, 'base64');
      if (audio.length > MAX_AUDIO_BYTES) throw new PayloadTooLargeException({ error: 'audio_too_large' });
      if (audio.length < 200) return this.unclear(user.id, '');
      this.checkLimit(user.id);
      try { transcript = await this.provider.transcribe(audio, mime); }
      catch (e) {
        if (e instanceof AiError) throw new BadGatewayException({ error: 'ai_unavailable', reason: e.message });
        throw e;
      }
      if (!transcript) return this.unclear(user.id, '');
    }
    const { settings, proposal } = await this.analyze(user.id, transcript, undefined, !b.audioBase64);
    if (!proposal) return this.unclear(user.id, transcript);
    const id = this.store(b.telegramId, user.id, transcript, proposal);
    return { status: 'ok', id, lang: settings.language, timezone: settings.timezone, defaultCurrency: settings.currency, transcript, proposal };
  }

  private async unclear(userId: string, transcript: string): Promise<ParseResult> {
    const s = await loadSettings(this.db, userId);
    return { status: 'unclear', lang: s.language, timezone: s.timezone, defaultCurrency: s.currency, transcript };
  }

  async retype(b: RetypeBody): Promise<ParseResult> {
    const p = this.take(b.telegramId, b.id, true);
    const { settings, proposal } = await this.analyze(p.userId, p.transcript, b.kind);
    if (!proposal) return { status: 'unclear', lang: settings.language, timezone: settings.timezone, defaultCurrency: settings.currency, transcript: p.transcript };
    const id = this.store(p.telegramId, p.userId, p.transcript, proposal);
    return { status: 'ok', id, lang: settings.language, timezone: settings.timezone, defaultCurrency: settings.currency, transcript: p.transcript, proposal };
  }

  cancel(b: RefBody): { ok: true } {
    this.take(b.telegramId, b.id, true);
    return { ok: true };
  }

  async confirm(b: RefBody): Promise<ConfirmResult> {
    const p = this.take(b.telegramId, b.id, true); // сразу удаляем: повторное нажатие не создаст дубль
    const u: AuthUser = { id: p.userId, telegramId: p.telegramId };
    const s = await loadSettings(this.db, p.userId);
    const x = p.proposal;
    try {
      if (x.kind === 'task') {
        const t = await this.tasks.create(u, { title: x.title, notes: x.body ?? undefined, priority: x.priority, dueAt: x.dueAt });
        return { kind: 'task', title: t.title, lang: s.language };
      }
      if (x.kind === 'note') {
        const n = await this.notes.create(u, { title: x.title, body: x.body ?? '' });
        return { kind: 'note', title: n.title || x.title, lang: s.language };
      }
      const currency = x.currency ?? s.currency;
      const accounts = await this.finance.accounts(u);
      let acc = accounts.find((a) => a.currency === currency);
      if (!acc) {
        const created = await this.finance.createAccount(u, { name: `${CASH_NAME[s.language] ?? 'Cash'} ${currency}`, type: 'cash', currency, openingBalance: '0' });
        acc = created;
      }
      await this.finance.createTransaction(u, {
        accountId: acc.id, kind: x.kind, amount: x.amount ?? '0', categoryId: x.categoryId, occurredAt: x.occurredAt ?? undefined,
        note: x.title.slice(0, 500) || undefined, merchant: x.merchant ?? undefined,
      });
      return { kind: x.kind, title: x.title, lang: s.language, amount: x.amount ?? undefined, currency, accountName: acc.name };
    } catch (e) {
      // создание не удалось (например, сбой базы): возвращаем предложение, чтобы можно было нажать «Записать» ещё раз
      this.pending.set(b.id, { ...p, expiresAt: Date.now() + PENDING_TTL_MS });
      throw e;
    }
  }
}

@ApiExcludeController()
@UseGuards(BotGuard)
@Throttle({ default: { limit: 600, ttl: 60_000 } })
@Controller('bot')
export class AiController {
  constructor(private readonly svc: AiService) {}
  @Post('parse') @HttpCode(200) parse(@Body(new ZodPipe(parseBodySchema)) b: ParseBody) { return this.svc.parse(b); }
  @Post('retype') @HttpCode(200) retype(@Body(new ZodPipe(retypeSchema)) b: RetypeBody) { return this.svc.retype(b); }
  @Post('confirm') @HttpCode(200) confirm(@Body(new ZodPipe(refSchema)) b: RefBody) { return this.svc.confirm(b); }
  @Post('cancel') @HttpCode(200) cancel(@Body(new ZodPipe(refSchema)) b: RefBody) { return this.svc.cancel(b); }
}

@Module({
  imports: [AuthModule, TasksModule, NotesModule, FinanceModule],
  providers: [
    {
      provide: AI_PROVIDER, inject: [CONFIG],
      useFactory: (cfg: AppConfig): AiProvider | null => (cfg.OPENAI_API_KEY ? new OpenAiProvider(cfg.OPENAI_API_KEY, cfg.OPENAI_CHAT_MODEL, cfg.OPENAI_TRANSCRIBE_MODEL) : null),
    },
    BotGuard, AiService,
  ],
  controllers: [AiController],
})
export class AiModule {}

