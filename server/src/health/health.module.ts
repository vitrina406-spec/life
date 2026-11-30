import { Controller, Get, Inject, Module, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { sql, type Db } from '@life/database';
import { DB } from '../db/db.module';

@ApiTags('health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Db) {}
  @Get() live() { return { status: 'ok' }; }
  @Get('ready') async ready() {
    try { await this.db.execute(sql`SELECT 1`); return { status: 'ok', db: 'up' }; }
    catch { throw new ServiceUnavailableException({ status: 'error', db: 'down' }); }
  }
}
@Module({ controllers: [HealthController] })
export class HealthModule {}
