import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/app';
import { loadConfig, type AppConfig } from '../src/config';

export const BOT_TOKEN = '123456:TEST_BOT_TOKEN_for_unit_tests_only';

export function testConfig(over: Record<string, string> = {}): AppConfig {
  return loadConfig({
    NODE_ENV: 'test', DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://life:life@localhost:5432/life_test', BOT_TOKEN,
    JWT_SECRET: 'test-secret-test-secret-test-secret-123456', DEV_AUTH: 'true', RATE_LIMIT_PER_MINUTE: '100000', ...over,
  });
}
export async function startApp(over: Record<string, string> = {}): Promise<INestApplication> {
  const app = await createApp(testConfig(over));
  await app.init();
  return app;
}
let counter = Math.floor(Math.random() * 1e9);
export async function login(app: INestApplication, name = 'Test', lang = 'en') {
  const telegramId = 1_000_000_000 + counter++;
  const res = await request(app.getHttpServer()).post('/api/auth/dev').send({ telegramId, firstName: name, languageCode: lang }).expect(201);
  const token = res.body.token as string;
  const auth = { Authorization: `Bearer ${token}` };
  return { telegramId, token, auth, get: (p: string) => request(app.getHttpServer()).get('/api' + p).set(auth), post: (p: string, b?: object) => request(app.getHttpServer()).post('/api' + p).set(auth).send(b), patch: (p: string, b?: object) => request(app.getHttpServer()).patch('/api' + p).set(auth).send(b), del: (p: string) => request(app.getHttpServer()).delete('/api' + p).set(auth) };
}
export type Client = Awaited<ReturnType<typeof login>>;
