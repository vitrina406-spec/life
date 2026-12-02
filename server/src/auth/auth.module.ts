import { Body, Controller, ForbiddenException, Inject, Injectable, Module, Post, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { eq, users, userSettings, categories, type Db } from '@life/database';
import { defaultCategories, detectLang } from '@life/i18n';
import { CONFIG, type AppConfig } from '../config';
import { DB } from '../db/db.module';
import { ZodPipe } from '../common/zod.pipe';
import { InitDataError, validateInitData, type TelegramUser } from './init-data';
import { signSession } from './session';

const telegramBody = z.object({ initData: z.string().min(1).max(8192) });
const devBody = z.object({ telegramId: z.number().int().positive(), firstName: z.string().min(1).max(64).default('Dev'), languageCode: z.string().max(8).optional() });

@Injectable()
export class AuthService {
  constructor(@Inject(CONFIG) private readonly cfg: AppConfig, @Inject(DB) private readonly db: Db) {}

  async loginWithTelegram(initData: string) {
    try {
      const v = validateInitData(initData, this.cfg.BOT_TOKEN, { maxAgeSeconds: this.cfg.INIT_DATA_MAX_AGE_SECONDS });
      return await this.issue(v.user);
    } catch (e) {
      if (e instanceof InitDataError) throw new UnauthorizedException({ error: 'invalid_init_data', reason: e.code });
      throw e;
    }
  }

  async issue(tg: TelegramUser) {
    const result = await this.ensureUser(tg);
    const token = await signSession({ uid: result.id, tg: result.telegramId }, this.cfg.JWT_SECRET, this.cfg.SESSION_TTL_SECONDS);
    return { token, expiresInSeconds: this.cfg.SESSION_TTL_SECONDS };
  }

  /** Находит или создаёт пользователя (с настройками и категориями по умолчанию). Используется входом и ботом. */
  async ensureUser(tg: TelegramUser) {
    const lang = detectLang(tg.language_code);
    return this.db.transaction(async (tx) => {
      const [existing] = await tx.select().from(users).where(eq(users.telegramId, tg.id)).limit(1);
      if (existing && existing.deletedAt) {
        // аккаунт был удалён: заводим чистый, данные не восстанавливаются
        await tx.delete(users).where(eq(users.id, existing.id));
      }
      const [row] = await tx.insert(users).values({
        telegramId: tg.id, username: tg.username ?? null, firstName: tg.first_name, lastName: tg.last_name ?? null, languageCode: tg.language_code ?? null, lastSeenAt: new Date(),
      }).onConflictDoUpdate({ target: users.telegramId, set: { username: tg.username ?? null, firstName: tg.first_name, lastName: tg.last_name ?? null, lastSeenAt: new Date() } }).returning();
      const user = row!;
      const created = await tx.insert(userSettings).values({ userId: user.id, language: lang }).onConflictDoNothing().returning({ userId: userSettings.userId });
      if (created.length) {
        const cats = defaultCategories[lang];
        const rows = [
          ...cats.expense.map(([icon, name]) => ({ userId: user.id, kind: 'expense' as const, icon, name })),
          ...cats.income.map(([icon, name]) => ({ userId: user.id, kind: 'income' as const, icon, name })),
        ];
        await tx.insert(categories).values(rows).onConflictDoNothing();
      }
      return user;
    });
  }
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('telegram')
  telegram(@Body(new ZodPipe(telegramBody)) body: z.infer<typeof telegramBody>) {
    return this.auth.loginWithTelegram(body.initData);
  }

  /** Только для локальной разработки и тестов. */
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('dev')
  dev(@Body(new ZodPipe(devBody)) body: z.infer<typeof devBody>) {
    if (!this.cfg.DEV_AUTH || this.cfg.NODE_ENV === 'production') throw new ForbiddenException({ error: 'dev_auth_disabled' });
    return this.auth.issue({ id: body.telegramId, first_name: body.firstName, language_code: body.languageCode });
  }
}

@Module({ providers: [AuthService], controllers: [AuthController], exports: [AuthService] })
export class AuthModule {}
