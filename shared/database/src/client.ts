import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Db = NodePgDatabase<typeof schema>;
export interface DbHandle { db: Db; pool: Pool }

export function createDb(connectionString: string, opts?: { max?: number }): DbHandle {
  const pool = new Pool({ connectionString, max: opts?.max ?? 10 });
  return { db: drizzle(pool, { schema }), pool };
}
