import { Controller, Get, Inject, Injectable, Module, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { and, categories, count, desc, eq, gte, inArray, lt, notes, sql, tasks, transactions, type Db } from '@life/database';
import { addDaysStr, dayBounds, localDateString, monthBounds, zonedMidnightUtc, type DashboardDto, type FinanceAnalyticsDto, type TaskStatsDto } from '@life/types';
import { DB } from '../db/db.module';
import { AuthGuard, CurrentUser, type AuthUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { loadSettings } from '../common/settings';
import { FinanceModule, FinanceService } from '../finance/finance.module';
import { toTaskDto } from '../tasks/tasks.module';
import { toNoteDto } from '../notes/notes.module';

const periodQuery = z.object({ period: z.enum(['week', 'month', 'year']).default('month') });
type PeriodQuery = z.infer<typeof periodQuery>;

/** Диапазон в поясе пользователя: неделя = последние 7 дней включая сегодня. */
function rangeFor(period: PeriodQuery['period'], now: Date, tz: string): { start: Date; end: Date; from: string; to: string } {
  const today = localDateString(now, tz);
  let fromDate: string, nextDate: string;
  if (period === 'week') { fromDate = addDaysStr(today, -6); nextDate = addDaysStr(today, 1); }
  else if (period === 'month') { const m = monthBounds(now, tz); fromDate = localDateString(m.start, tz); nextDate = localDateString(m.end, tz); }
  else { const y = today.slice(0, 4); fromDate = `${y}-01-01`; nextDate = `${Number(y) + 1}-01-01`; }
  return { start: zonedMidnightUtc(fromDate, tz), end: zonedMidnightUtc(nextDate, tz), from: fromDate, to: addDaysStr(nextDate, -1) };
}

@Injectable()
export class DashboardService {
  constructor(@Inject(DB) private readonly db: Db, private readonly finance: FinanceService) {}

  async dashboard(u: AuthUser): Promise<DashboardDto> {
    const s = await loadSettings(this.db, u.id);
    const now = new Date();
    const day = dayBounds(now, s.timezone);
    const month = monthBounds(now, s.timezone);
    const open = and(eq(tasks.userId, u.id), inArray(tasks.status, ['todo', 'doing']));

    const todayTasks = await this.db.select().from(tasks)
      .where(and(open, gte(tasks.dueAt, day.start), lt(tasks.dueAt, day.end))).orderBy(desc(tasks.priority), tasks.dueAt).limit(20);
    const [overdue] = await this.db.select({ n: count() }).from(tasks).where(and(open, lt(tasks.dueAt, day.start)));
    const [doneToday] = await this.db.select({ n: count() }).from(tasks).where(and(eq(tasks.userId, u.id), eq(tasks.status, 'done'), gte(tasks.completedAt, day.start), lt(tasks.completedAt, day.end)));
    const [openTotal] = await this.db.select({ n: count() }).from(tasks).where(open);

    const accounts = await this.finance.accounts(u);
    const byCur = new Map<string, number>();
    for (const a of accounts) byCur.set(a.currency, (byCur.get(a.currency) ?? 0) + a.balanceMinor);
    const balances = Array.from(byCur, ([currency, totalMinor]) => ({ currency, totalMinor }));

    const monthly = await this.db.select({ kind: transactions.kind, total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)` })
      .from(transactions).where(and(eq(transactions.userId, u.id), eq(transactions.currency, s.currency), gte(transactions.occurredAt, month.start), lt(transactions.occurredAt, month.end), inArray(transactions.kind, ['income', 'expense']))).groupBy(transactions.kind);
    const sumOf = (k: string) => Number(monthly.find((m) => m.kind === k)?.total ?? 0);

    const recent = await this.db.select().from(notes).where(and(eq(notes.userId, u.id), sql`${notes.archivedAt} IS NULL`)).orderBy(desc(notes.updatedAt)).limit(3);

    return {
      date: day.date, timezone: s.timezone,
      tasks: { today: todayTasks.map(toTaskDto), overdueCount: overdue?.n ?? 0, doneTodayCount: doneToday?.n ?? 0, openTotal: openTotal?.n ?? 0 },
      finance: { currency: s.currency, balances, monthIncomeMinor: sumOf('income'), monthExpenseMinor: sumOf('expense'), accountsCount: accounts.length },
      recentNotes: recent.map(toNoteDto),
    };
  }

  async financeAnalytics(u: AuthUser, q: PeriodQuery): Promise<FinanceAnalyticsDto> {
    const s = await loadSettings(this.db, u.id);
    const r = rangeFor(q.period, new Date(), s.timezone);
    const base = and(eq(transactions.userId, u.id), eq(transactions.currency, s.currency), gte(transactions.occurredAt, r.start), lt(transactions.occurredAt, r.end));
    const totals = await this.db.select({ kind: transactions.kind, total: sql<string>`COALESCE(SUM(${transactions.amountMinor}), 0)` }).from(transactions).where(and(base, inArray(transactions.kind, ['income', 'expense']))).groupBy(transactions.kind);
    const byCat = await this.db.select({ categoryId: transactions.categoryId, name: categories.name, total: sql<string>`SUM(${transactions.amountMinor})` })
      .from(transactions).leftJoin(categories, eq(categories.id, transactions.categoryId))
      .where(and(base, eq(transactions.kind, 'expense'))).groupBy(transactions.categoryId, categories.name).orderBy(desc(sql`SUM(${transactions.amountMinor})`));
    const dayExpr = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${s.timezone}, 'YYYY-MM-DD')`;
    const byDay = await this.db.select({ date: dayExpr, kind: transactions.kind, total: sql<string>`SUM(${transactions.amountMinor})` })
      .from(transactions).where(and(base, inArray(transactions.kind, ['income', 'expense']))).groupBy(sql`1`, transactions.kind).orderBy(sql`1`);
    const days = new Map<string, { date: string; incomeMinor: number; expenseMinor: number }>();
    for (const row of byDay) {
      const d = days.get(row.date) ?? { date: row.date, incomeMinor: 0, expenseMinor: 0 };
      if (row.kind === 'income') d.incomeMinor = Number(row.total); else d.expenseMinor = Number(row.total);
      days.set(row.date, d);
    }
    const t = (k: string) => Number(totals.find((x) => x.kind === k)?.total ?? 0);
    return {
      currency: s.currency, from: r.from, to: r.to, incomeMinor: t('income'), expenseMinor: t('expense'),
      byCategory: byCat.map((c) => ({ categoryId: c.categoryId, name: c.name ?? '', expenseMinor: Number(c.total) })),
      byDay: Array.from(days.values()),
    };
  }

  async taskStats(u: AuthUser, q: PeriodQuery): Promise<TaskStatsDto> {
    const s = await loadSettings(this.db, u.id);
    const r = rangeFor(q.period, new Date(), s.timezone);
    const [completed] = await this.db.select({ n: count() }).from(tasks).where(and(eq(tasks.userId, u.id), gte(tasks.completedAt, r.start), lt(tasks.completedAt, r.end)));
    const [created] = await this.db.select({ n: count() }).from(tasks).where(and(eq(tasks.userId, u.id), gte(tasks.createdAt, r.start), lt(tasks.createdAt, r.end)));
    const [overdue] = await this.db.select({ n: count() }).from(tasks).where(and(eq(tasks.userId, u.id), inArray(tasks.status, ['todo', 'doing']), lt(tasks.dueAt, new Date())));
    const dayExpr = sql<string>`to_char(${tasks.completedAt} AT TIME ZONE ${s.timezone}, 'YYYY-MM-DD')`;
    const byDay = await this.db.select({ date: dayExpr, n: count() }).from(tasks).where(and(eq(tasks.userId, u.id), gte(tasks.completedAt, r.start), lt(tasks.completedAt, r.end))).groupBy(sql`1`).orderBy(sql`1`);
    return { from: r.from, to: r.to, completed: completed?.n ?? 0, created: created?.n ?? 0, overdue: overdue?.n ?? 0, byDay: byDay.map((d) => ({ date: d.date, completed: d.n })) };
  }
}

@ApiTags('dashboard')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class DashboardController {
  constructor(private readonly svc: DashboardService) {}
  @Get('dashboard') dashboard(@CurrentUser() u: AuthUser) { return this.svc.dashboard(u); }
  @Get('analytics/finance') finance(@CurrentUser() u: AuthUser, @Query(new ZodPipe(periodQuery)) q: PeriodQuery) { return this.svc.financeAnalytics(u, q); }
  @Get('analytics/tasks') tasks(@CurrentUser() u: AuthUser, @Query(new ZodPipe(periodQuery)) q: PeriodQuery) { return this.svc.taskStats(u, q); }
}

@Module({ imports: [FinanceModule], providers: [DashboardService], controllers: [DashboardController] })
export class DashboardModule {}
