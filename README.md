# LIFE — Telegram Mini App

Задачі, особисті фінанси та нотатки в одному Telegram Mini App.

```
site/            Mini App (React, Vite, Tailwind)
bot/             Telegram-бот (grammY)
server/          API і робота з базою (NestJS, Drizzle, PostgreSQL)
shared/          спільний код: types, i18n (ru/en/de/uk), database (схема, міграції)
infrastructure/  Dockerfile і nginx
```

## Запуск (без Docker)
Потрібні Node ≥ 22, pnpm, PostgreSQL 16.

```
cp .env.example .env        # заповнити свої значення (BOT_TOKEN, JWT_SECRET, DATABASE_URL)
pnpm install
pnpm build
pnpm db:migrate
pnpm dev                    # API + сайт; бот: pnpm dev:bot
```

## Vercel (только `site`)
Vercel подходит только для `site` (статика). `server` (API + PostgreSQL) и `bot` — постоянно работающие процессы, их нужно размещать отдельно (VPS, Railway, Render, Fly и т.п.).
1. Залить весь репозиторий на GitHub.
2. Vercel → Import → Root Directory: `site`.
3. В `site/vercel.json` заменить `YOUR-API-HOST` на адрес развёрнутого API.
4. API-хосту задать переменные из `.env.example` (`BOT_TOKEN`, `JWT_SECRET`, `DATABASE_URL`, `WEBAPP_URL` = адрес Vercel) и один раз выполнить `pnpm db:migrate`.
5. В BotFather указать адрес Vercel как Mini App.

## Docker
`docker compose up --build` (змінні — з `.env`).

## Перевірки
`pnpm typecheck` · `pnpm test` (тестам API потрібна PostgreSQL, `TEST_DATABASE_URL`).
