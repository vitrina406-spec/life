import { CanActivate, createParamDecorator, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, eq, isNull, users, type Db } from '@life/database';
import type { Request } from 'express';
import { CONFIG, type AppConfig } from '../config';
import { verifySession } from '../auth/session';
import { DB } from '../db/db.module';

export interface AuthUser { id: string; telegramId: number }
export type AuthedRequest = Request & { user?: AuthUser };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(CONFIG) private readonly cfg: AppConfig, @Inject(DB) private readonly db: Db) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const claims = token ? await verifySession(token, this.cfg.JWT_SECRET) : null;
    if (!claims) throw new UnauthorizedException({ error: 'unauthorized' });
    // удалённый аккаунт больше не может пользоваться старым токеном
    const [row] = await this.db.select({ id: users.id }).from(users).where(and(eq(users.id, claims.uid), isNull(users.deletedAt))).limit(1);
    if (!row) throw new UnauthorizedException({ error: 'unauthorized' });
    req.user = { id: claims.uid, telegramId: claims.tg };
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest<AuthedRequest>().user!);
