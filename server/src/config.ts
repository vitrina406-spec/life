import { z } from 'zod';

const bool = z.union([z.boolean(), z.string()]).transform((v) => v === true || v === 'true' || v === '1');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3001),
  DATABASE_URL: z.string().min(1),
  BOT_TOKEN: z.string().min(10),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET должен быть не короче 32 символов'),
  SESSION_TTL_SECONDS: z.coerce.number().int().default(12 * 3600),
  INIT_DATA_MAX_AGE_SECONDS: z.coerce.number().int().default(24 * 3600),
  /** Вход без Telegram для локальной разработки и тестов. В production запрещён. */
  DEV_AUTH: bool.default(false),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  SWAGGER_ENABLED: bool.default(false),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().default(180),
  RUN_MIGRATIONS: bool.default(false),
  /** Общий секрет между ботом и API. Пока не задан, голосовой ввод через бота выключен. */
  BOT_API_SECRET: z.string().min(24, 'BOT_API_SECRET должен быть не короче 24 символов').optional(),
  /** Ключ OpenAI для распознавания речи и определения раздела. Хранится только на сервере. */
  OPENAI_API_KEY: z.string().min(10).optional(),
  OPENAI_CHAT_MODEL: z.string().default('gpt-4o-mini'),
  OPENAI_TRANSCRIBE_MODEL: z.string().default('gpt-4o-mini-transcribe'),
  /** Защита от неожиданных расходов: сколько голосовых/текстовых запросов в сутки на одного пользователя. */
  AI_DAILY_LIMIT: z.coerce.number().int().min(1).default(100),
});
export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error('Некорректная конфигурация: ' + msg);
  }
  const cfg = parsed.data;
  if (cfg.NODE_ENV === 'production' && cfg.DEV_AUTH) throw new Error('DEV_AUTH запрещён в production');
  return cfg;
}
export const CONFIG = Symbol('CONFIG');
