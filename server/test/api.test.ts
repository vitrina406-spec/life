import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { BOT_TOKEN, login, startApp, testConfig } from './helpers';
import { signInitData } from '../src/auth/init-data';
import { loadConfig } from '../src/config';

let app: INestApplication;
beforeAll(async () => { app = await startApp(); });
afterAll(async () => { await app.close(); });
const http = () => request(app.getHttpServer());

describe('авторизация', () => {
  it('вход через подписанный initData создаёт пользователя и настройки', async () => {
    const user = JSON.stringify({ id: 777001, first_name: 'Аня', language_code: 'uk' });
    const initData = signInitData({ auth_date: String(Math.floor(Date.now() / 1000)), user }, BOT_TOKEN);
    const r = await http().post('/api/auth/telegram').send({ initData }).expect(201);
    const me = await http().get('/api/me').set('Authorization', `Bearer ${r.body.token}`).expect(200);
    expect(me.body.telegramId).toBe(777001);
    expect(me.body.settings.language).toBe('uk');
    expect(me.body.settings.onboardingCompleted).toBe(false);
    expect(me.body.flags['module.tasks']).toBe(true);
    expect(me.body.flags['feature.ai']).toBe(false);
  });
  it('повторный вход возвращает того же пользователя', async () => {
    const user = JSON.stringify({ id: 777002, first_name: 'A' });
    const initData = signInitData({ auth_date: String(Math.floor(Date.now() / 1000)), user }, BOT_TOKEN);
    const a = await http().post('/api/auth/telegram').send({ initData }).expect(201);
    const b = await http().post('/api/auth/telegram').send({ initData }).expect(201);
    const ma = await http().get('/api/me').set('Authorization', `Bearer ${a.body.token}`);
    const mb = await http().get('/api/me').set('Authorization', `Bearer ${b.body.token}`);
    expect(ma.body.id).toBe(mb.body.id);
  });
  it('подделанный initData не даёт токен', async () => {
    const user = JSON.stringify({ id: 1, first_name: 'Eve' });
    const initData = signInitData({ auth_date: String(Math.floor(Date.now() / 1000)), user }, 'wrong:token_value_for_attacker');
    const r = await http().post('/api/auth/telegram').send({ initData }).expect(401);
    expect(r.body.error).toBe('invalid_init_data');
  });
  it('защищённые маршруты требуют токен', async () => {
    await http().get('/api/me').expect(401);
    await http().get('/api/tasks').expect(401);
    await http().get('/api/dashboard').expect(401);
    await http().get('/api/me').set('Authorization', 'Bearer garbage').expect(401);
  });
  it('dev-вход запрещён, когда DEV_AUTH выключен, и в production', async () => {
    const off = await startApp({ DEV_AUTH: 'false' });
    await request(off.getHttpServer()).post('/api/auth/dev').send({ telegramId: 5 }).expect(403);
    await off.close();
    expect(() => loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'x', BOT_TOKEN: '1234567890:abc', JWT_SECRET: 'x'.repeat(40), DEV_AUTH: 'true' })).toThrow(/DEV_AUTH/);
    expect(() => testConfig({ JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });
  it('/health и /health/ready', async () => {
    await http().get('/api/health').expect(200);
    const r = await http().get('/api/health/ready').expect(200);
    expect(r.body.db).toBe('up');
  });
  it('заголовки безопасности включены', async () => {
    const r = await http().get('/api/health');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});

describe('настройки и онбординг', () => {
  it('сохраняет язык, валюту, пояс, модули и завершает онбординг', async () => {
    const c = await login(app, 'Max', 'de');
    const r = await c.patch('/me/settings', { language: 'de', currency: 'eur', timezone: 'Europe/Berlin', modules: ['tasks', 'finance'], goals: ['finance'], completeOnboarding: true }).expect(200);
    expect(r.body.settings).toMatchObject({ language: 'de', currency: 'EUR', timezone: 'Europe/Berlin', modules: ['tasks', 'finance'], onboardingCompleted: true });
  });
  it('устаревшее имя пояса из браузера (Europe/Kiev) нормализуется, аналитика не падает', async () => {
    const c = await login(app);
    const r = await c.patch('/me/settings', { timezone: 'Europe/Kiev' }).expect(200);
    expect(r.body.settings.timezone).toBe('Europe/Kyiv');
    await c.get('/analytics/finance?period=month').expect(200);
    await c.get('/analytics/tasks?period=week').expect(200);
  });
  it('отклоняет неверные значения', async () => {
    const c = await login(app);
    await c.patch('/me/settings', { timezone: 'Mars/Base' }).expect(400);
    await c.patch('/me/settings', { currency: 'EURO' }).expect(400);
    await c.patch('/me/settings', { language: 'fr' }).expect(400);
  });
});

describe('изоляция данных между пользователями', () => {
  it('пользователь B не видит и не может менять задачи, заметки и счета пользователя A', async () => {
    const a = await login(app, 'A'); const b = await login(app, 'B');
    const task = (await a.post('/tasks', { title: 'секретная задача' }).expect(201)).body;
    const note = (await a.post('/notes', { title: 'секрет', body: 'пароль' }).expect(201)).body;
    const acc = (await a.post('/finance/accounts', { name: 'Карта', currency: 'EUR', openingBalance: '100' }).expect(201)).body;
    const tx = (await a.post('/finance/transactions', { accountId: acc.id, kind: 'expense', amount: '10' }).expect(201)).body;

    expect((await b.get('/tasks?filter=all')).body).toEqual([]);
    expect((await b.get('/notes')).body).toEqual([]);
    expect((await b.get('/finance/accounts')).body).toEqual([]);
    expect((await b.get('/finance/transactions')).body).toEqual([]);
    await b.patch(`/tasks/${task.id}`, { title: 'взлом' }).expect(404);
    await b.del(`/tasks/${task.id}`).expect(404);
    await b.patch(`/notes/${note.id}`, { title: 'взлом' }).expect(404);
    await b.del(`/notes/${note.id}`).expect(404);
    await b.del(`/finance/transactions/${tx.id}`).expect(404);
    await b.del(`/finance/accounts/${acc.id}`).expect(404);
    // B не может добавить операцию на чужой счёт
    await b.post('/finance/transactions', { accountId: acc.id, kind: 'expense', amount: '1' }).expect(404);
    // у A всё осталось нетронутым
    expect((await a.get('/tasks?filter=all')).body[0].title).toBe('секретная задача');
    expect((await a.get('/finance/accounts')).body[0].balanceMinor).toBe(9000);
  });
  it('нельзя использовать чужую категорию', async () => {
    const a = await login(app); const b = await login(app);
    const catA = (await a.get('/finance/categories')).body.find((c: { kind: string }) => c.kind === 'expense');
    const accB = (await b.post('/finance/accounts', { name: 'X', currency: 'EUR' })).body;
    await b.post('/finance/transactions', { accountId: accB.id, kind: 'expense', amount: '5', categoryId: catA.id }).expect(400);
  });
});

describe('задачи', () => {
  it('создание, выполнение, возврат, архив, удаление и фильтры', async () => {
    const c = await login(app);
    const t = (await c.post('/tasks', { title: '  Позвонить клиенту  ', priority: 2 }).expect(201)).body;
    expect(t.title).toBe('Позвонить клиенту');
    expect((await c.get('/tasks?filter=open')).body).toHaveLength(1);
    const done = (await c.patch(`/tasks/${t.id}`, { done: true }).expect(200)).body;
    expect(done.status).toBe('done'); expect(done.completedAt).not.toBeNull();
    expect((await c.get('/tasks?filter=open')).body).toHaveLength(0);
    expect((await c.get('/tasks?filter=done')).body).toHaveLength(1);
    expect((await c.patch(`/tasks/${t.id}`, { done: false }).expect(200)).body.status).toBe('todo');
    await c.patch(`/tasks/${t.id}`, { archived: true }).expect(200);
    expect((await c.get('/tasks?filter=all')).body).toHaveLength(0);
    await c.del(`/tasks/${t.id}`).expect(204);
    await c.del(`/tasks/${t.id}`).expect(404);
  });
  it('валидация', async () => {
    const c = await login(app);
    await c.post('/tasks', { title: '' }).expect(400);
    await c.post('/tasks', { title: 'x', priority: 9 }).expect(400);
    await c.post('/tasks', { title: 'x', dueAt: 'завтра' }).expect(400);
    await c.patch('/tasks/not-a-uuid', { title: 'x' }).expect(400);
  });
  it('фильтр «сегодня» учитывает часовой пояс пользователя', async () => {
    const c = await login(app);
    await c.patch('/me/settings', { timezone: 'Pacific/Auckland' }); // UTC+12/13: «сегодня» заметно отличается от UTC
    const dash0 = (await c.get('/dashboard').expect(200)).body;
    const todayLocal: string = dash0.date;
    const [y, m, d] = todayLocal.split('-').map(Number) as [number, number, number];
    // полдень по Окленду (UTC+12/+13) — надёжно внутри локального дня
    const noonLocal = new Date(Date.UTC(y, m - 1, d, 12, 0, 0) - 13 * 3600_000 + 0).toISOString();
    const tomorrow = new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0) - 13 * 3600_000).toISOString();
    await c.post('/tasks', { title: 'сегодня', dueAt: noonLocal }).expect(201);
    await c.post('/tasks', { title: 'завтра', dueAt: tomorrow }).expect(201);
    const dash = (await c.get('/dashboard')).body;
    expect(dash.tasks.today.map((t: { title: string }) => t.title)).toEqual(['сегодня']);
    expect(dash.tasks.openTotal).toBe(2);
  });
});

describe('заметки', () => {
  it('создание, поиск (включая спецсимволы), избранное, архив', async () => {
    const c = await login(app);
    await c.post('/notes', { title: 'Идея', body: 'Скидка 50% на всё' }).expect(201);
    await c.post('/notes', { title: 'Другая', body: 'ничего особенного' }).expect(201);
    expect((await c.get('/notes?q=' + encodeURIComponent('50%'))).body).toHaveLength(1);
    expect((await c.get('/notes?q=' + encodeURIComponent('%'))).body).toHaveLength(1); // % — не шаблон
    expect((await c.get('/notes?q=' + encodeURIComponent('_'))).body).toHaveLength(0);
    const n = (await c.get('/notes')).body[0];
    await c.patch(`/notes/${n.id}`, { archived: true }).expect(200);
    expect((await c.get('/notes')).body).toHaveLength(1);
  });
});

describe('финансы', () => {
  it('баланс считается в целых единицах без ошибок float', async () => {
    const c = await login(app);
    const acc = (await c.post('/finance/accounts', { name: 'Наличные', type: 'cash', currency: 'EUR', openingBalance: '10,10' }).expect(201)).body;
    expect(acc.balanceMinor).toBe(1010);
    await c.post('/finance/transactions', { accountId: acc.id, kind: 'expense', amount: '0.10' }).expect(201);
    await c.post('/finance/transactions', { accountId: acc.id, kind: 'expense', amount: '0.20' }).expect(201);
    await c.post('/finance/transactions', { accountId: acc.id, kind: 'income', amount: '1 000,05' }).expect(201);
    const accounts = (await c.get('/finance/accounts')).body;
    expect(accounts[0].balanceMinor).toBe(1010 - 10 - 20 + 100005);
  });
  it('отклоняет неверные суммы', async () => {
    const c = await login(app);
    const acc = (await c.post('/finance/accounts', { name: 'A', currency: 'EUR' })).body;
    for (const amount of ['0', 'abc', '1.234', '-5']) {
      await c.post('/finance/transactions', { accountId: acc.id, kind: 'expense', amount }).expect(400);
    }
  });
  it('сводка Dashboard и аналитика по реальным данным', async () => {
    const c = await login(app, 'Dash', 'en');
    await c.patch('/me/settings', { currency: 'EUR', timezone: 'Europe/Berlin' });
    const acc = (await c.post('/finance/accounts', { name: 'Card', currency: 'EUR', openingBalance: '1000' })).body;
    const cats = (await c.get('/finance/categories')).body as { id: string; name: string; kind: string }[];
    const food = cats.find((x) => x.name === 'Groceries')!; const salary = cats.find((x) => x.name === 'Salary')!;
    await c.post('/finance/transactions', { accountId: acc.id, kind: 'expense', amount: '45', categoryId: food.id, merchant: 'Rewe' }).expect(201);
    await c.post('/finance/transactions', { accountId: acc.id, kind: 'expense', amount: '15.50', categoryId: food.id }).expect(201);
    await c.post('/finance/transactions', { accountId: acc.id, kind: 'income', amount: '2000', categoryId: salary.id }).expect(201);
    const d = (await c.get('/dashboard')).body;
    expect(d.finance.monthExpenseMinor).toBe(6050);
    expect(d.finance.monthIncomeMinor).toBe(200000);
    expect(d.finance.balances).toEqual([{ currency: 'EUR', totalMinor: 100000 - 6050 + 200000 }]);
    const an = (await c.get('/analytics/finance?period=month')).body;
    expect(an.expenseMinor).toBe(6050);
    expect(an.byCategory[0]).toMatchObject({ name: 'Groceries', expenseMinor: 6050 });
    expect(an.byDay.reduce((s: number, x: { expenseMinor: number }) => s + x.expenseMinor, 0)).toBe(6050);
    const wk = (await c.get('/analytics/finance?period=week')).body;
    expect(wk.expenseMinor).toBe(6050);
    await c.get('/analytics/finance?period=decade').expect(400);
  });
  it('операции в другой валюте не смешиваются с основной', async () => {
    const c = await login(app);
    await c.patch('/me/settings', { currency: 'EUR' });
    const usd = (await c.post('/finance/accounts', { name: 'USD', currency: 'USD', openingBalance: '0' })).body;
    await c.post('/finance/transactions', { accountId: usd.id, kind: 'expense', amount: '100' }).expect(201);
    const d = (await c.get('/dashboard')).body;
    expect(d.finance.monthExpenseMinor).toBe(0);
    expect(d.finance.balances).toEqual([{ currency: 'USD', totalMinor: -10000 }]);
  });
  it('аналитика задач', async () => {
    const c = await login(app);
    const t = (await c.post('/tasks', { title: 'x' })).body;
    await c.patch(`/tasks/${t.id}`, { done: true });
    const s = (await c.get('/analytics/tasks?period=week')).body;
    expect(s.completed).toBe(1); expect(s.created).toBe(1); expect(s.byDay).toHaveLength(1);
  });
});

describe('персональные данные (GDPR)', () => {
  it('экспорт содержит только данные пользователя', async () => {
    const a = await login(app); const b = await login(app);
    await a.post('/notes', { title: 'моя', body: 'a' }); await b.post('/notes', { title: 'чужая', body: 'b' });
    const r = await a.get('/me/export').expect(200);
    expect(r.headers['content-disposition']).toContain('life-export.json');
    expect(r.body.notes).toHaveLength(1); expect(r.body.notes[0].title).toBe('моя');
    expect(JSON.stringify(r.body)).not.toContain('чужая');
  });
  it('удаление аккаунта удаляет все данные и блокирует старый токен', async () => {
    const a = await login(app); const b = await login(app);
    await a.post('/tasks', { title: 't' }); await a.post('/notes', { title: 'n' }); await a.post('/finance/accounts', { name: 'x', currency: 'EUR' });
    await b.post('/tasks', { title: 'остаётся' });
    await a.del('/me').expect(204);
    await a.get('/me').expect(401);
    await a.get('/tasks').expect(401);
    expect((await b.get('/tasks')).body).toHaveLength(1); // данные другого пользователя не затронуты
  });
});
