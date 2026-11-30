import { Global, Inject, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { createDb, ensureFeatureFlags, runMigrations, type Db, type DbHandle } from '@life/database';
import { CONFIG, type AppConfig } from '../config';

export const DB = Symbol('DB');
export const DB_HANDLE = Symbol('DB_HANDLE');

@Injectable()
class DbLifecycle implements OnModuleDestroy {
  constructor(@Inject(DB_HANDLE) private readonly handle: DbHandle) {}
  async onModuleDestroy() { await this.handle.pool.end(); }
}

@Global()
@Module({
  providers: [
    {
      provide: DB_HANDLE,
      inject: [CONFIG],
      useFactory: async (cfg: AppConfig): Promise<DbHandle> => {
        if (cfg.RUN_MIGRATIONS) await runMigrations(cfg.DATABASE_URL);
        const h = createDb(cfg.DATABASE_URL);
        await ensureFeatureFlags(h.db);
        return h;
      },
    },
    { provide: DB, inject: [DB_HANDLE], useFactory: (h: DbHandle): Db => h.db },
    DbLifecycle,
  ],
  exports: [DB, DB_HANDLE],
})
export class DbModule {}
