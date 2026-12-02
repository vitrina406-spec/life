import { DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CONFIG, type AppConfig } from './config';
import { DbModule } from './db/db.module';
import { AuthModule } from './auth/auth.module';
import { MeModule } from './me/me.module';
import { TasksModule } from './tasks/tasks.module';
import { NotesModule } from './notes/notes.module';
import { FinanceModule } from './finance/finance.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { AiModule } from './ai/ai.module';

@Module({})
export class AppModule {
  static forRoot(cfg: AppConfig): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: cfg.RATE_LIMIT_PER_MINUTE }]),
        DbModule, AuthModule, MeModule, TasksModule, NotesModule, FinanceModule, DashboardModule, HealthModule, AiModule,
      ],
      providers: [{ provide: CONFIG, useValue: cfg }, { provide: APP_GUARD, useClass: ThrottlerGuard }],
      exports: [CONFIG],
    };
  }
}
