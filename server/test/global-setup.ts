import { Client } from 'pg';
import { runMigrations } from '@life/database';

export const TEST_DB_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://life:life@localhost:5432/life_test';

/** Создаёт чистую тестовую БД и применяет миграции перед запуском тестов. */
export default async function setup() {
  const url = new URL(TEST_DB_URL);
  const dbName = url.pathname.slice(1);
  url.pathname = '/postgres';
  const admin = new Client({ connectionString: url.toString() });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${dbName}"`);
  await admin.end();
  await runMigrations(TEST_DB_URL);
  process.env.TEST_DATABASE_URL = TEST_DB_URL;
}
