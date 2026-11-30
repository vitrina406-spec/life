import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, Patch, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { and, eq, sql, featureFlags, users, userSettings, auditLogs, tasks, notes, financialAccounts, categories, transactions, goals, habits, habitLogs, budgets, projects, tags, calendarEvents, reminders, type Db } from '@life/database';
import { settingsUpdateSchema, type MeDto, type SettingsUpdate } from '@life/types';
import { DB } from '../db/db.module';
import { AuthGuard, CurrentUser, type AuthUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { loadSettings, toSettingsDto } from '../common/settings';

@Injectable()
export class MeService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async flags(): Promise<Record<string, boolean>> {
    const rows = await this.db.select().from(featureFlags);
    return Object.fromEntries(rows.map((f) => [f.key, f.enabled]));
  }

  async me(u: AuthUser): Promise<MeDto> {
    const [user] = await this.db.select().from(users).where(eq(users.id, u.id)).limit(1);
    const s = await loadSettings(this.db, u.id);
    return { id: user!.id, telegramId: user!.telegramId, firstName: user!.firstName, username: user!.username, settings: toSettingsDto(s), flags: await this.flags() };
  }

  async updateSettings(u: AuthUser, patch: SettingsUpdate): Promise<MeDto> {
    const set: Partial<typeof userSettings.$inferInsert> = { updatedAt: new Date() };
    if (patch.language) set.language = patch.language;
    if (patch.currency) set.currency = patch.currency;
    if (patch.timezone) {
      // Node (ICU) принимает больше названий, чем PostgreSQL; пояс используется в SQL, поэтому проверяем по базе
      const ok = await this.db.execute(sql`select 1 from pg_timezone_names where name = ${patch.timezone} limit 1`);
      if (ok.rows.length === 0) throw new BadRequestException({ error: 'invalid_timezone' });
      set.timezone = patch.timezone;
    }
    if (patch.theme) set.theme = patch.theme;
    if (patch.goals) set.goals = patch.goals;
    if (patch.modules) set.modules = patch.modules;
    if (patch.notifications) set.notifications = patch.notifications;
    if (patch.widgets) set.widgets = patch.widgets;
    if (patch.completeOnboarding) set.onboardingCompletedAt = new Date();
    await this.db.update(userSettings).set(set).where(eq(userSettings.userId, u.id));
    return this.me(u);
  }

  /** Экспорт всех персональных данных пользователя (GDPR: право на переносимость). */
  async exportAll(u: AuthUser) {
    const [user] = await this.db.select().from(users).where(eq(users.id, u.id));
    const data = {
      exportedAt: new Date().toISOString(),
      user: user ? { telegramId: user.telegramId, username: user.username, firstName: user.firstName, createdAt: user.createdAt } : null,
      settings: await loadSettings(this.db, u.id),
      tasks: await this.db.select().from(tasks).where(eq(tasks.userId, u.id)),
      notes: await this.db.select().from(notes).where(eq(notes.userId, u.id)),
      accounts: await this.db.select().from(financialAccounts).where(eq(financialAccounts.userId, u.id)),
      categories: await this.db.select().from(categories).where(eq(categories.userId, u.id)),
      transactions: await this.db.select().from(transactions).where(eq(transactions.userId, u.id)),
      budgets: await this.db.select().from(budgets).where(eq(budgets.userId, u.id)),
      goals: await this.db.select().from(goals).where(eq(goals.userId, u.id)),
      habits: await this.db.select().from(habits).where(eq(habits.userId, u.id)),
      habitLogs: await this.db.select().from(habitLogs).where(eq(habitLogs.userId, u.id)),
      projects: await this.db.select().from(projects).where(eq(projects.userId, u.id)),
      tags: await this.db.select().from(tags).where(eq(tags.userId, u.id)),
      calendarEvents: await this.db.select().from(calendarEvents).where(eq(calendarEvents.userId, u.id)),
      reminders: await this.db.select().from(reminders).where(eq(reminders.userId, u.id)),
    };
    await this.db.insert(auditLogs).values({ actorId: u.id, action: 'data.exported' });
    return data;
  }

  /** Полное удаление аккаунта: каскадно удаляются все пользовательские данные. */
  async deleteAccount(u: AuthUser): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(auditLogs).values({ actorId: u.id, action: 'account.deleted' }); // без персональных данных
      await tx.delete(users).where(and(eq(users.id, u.id)));
    });
  }
}

@ApiTags('me')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('me')
export class MeController {
  constructor(private readonly svc: MeService) {}
  @Get() me(@CurrentUser() u: AuthUser) { return this.svc.me(u); }
  @Patch('settings') settings(@CurrentUser() u: AuthUser, @Body(new ZodPipe(settingsUpdateSchema)) body: SettingsUpdate) { return this.svc.updateSettings(u, body); }
  @Get('export')
  async export(@CurrentUser() u: AuthUser, @Res() res: Response) {
    const data = await this.svc.exportAll(u);
    res.setHeader('Content-Disposition', 'attachment; filename="life-export.json"');
    res.json(data);
  }
  @Delete() @HttpCode(204) async remove(@CurrentUser() u: AuthUser) { await this.svc.deleteAccount(u); }
}

@Module({ providers: [MeService], controllers: [MeController], exports: [MeService] })
export class MeModule {}
