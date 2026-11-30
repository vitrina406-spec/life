import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { and, asc, categories, desc, eq, financialAccounts, isNull, sql, transactions, type Db } from '@life/database';
import { accountCreateSchema, categoryCreateSchema, toMinor, transactionCreateSchema, type AccountDto, type CategoryDto, type TransactionDto } from '@life/types';
import { DB } from '../db/db.module';
import { AuthGuard, CurrentUser, type AuthUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';

type AccountCreate = z.infer<typeof accountCreateSchema>;
type CategoryCreate = z.infer<typeof categoryCreateSchema>;
type TxCreate = z.infer<typeof transactionCreateSchema>;
const txQuery = z.object({ accountId: z.string().uuid().optional(), limit: z.coerce.number().int().min(1).max(200).default(50), offset: z.coerce.number().int().min(0).default(0) });
type TxQuery = z.infer<typeof txQuery>;

const toTxDto = (t: typeof transactions.$inferSelect): TransactionDto => ({
  id: t.id, accountId: t.accountId, categoryId: t.categoryId, kind: t.kind, amountMinor: t.amountMinor, currency: t.currency,
  occurredAt: t.occurredAt.toISOString(), note: t.note, merchant: t.merchant,
});

@Injectable()
export class FinanceService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Баланс счёта = начальный остаток + доходы − расходы − исходящие переводы + входящие переводы. Всё в целых минимальных единицах. */
  async accounts(u: AuthUser): Promise<AccountDto[]> {
    const accs = await this.db.select().from(financialAccounts).where(and(eq(financialAccounts.userId, u.id), isNull(financialAccounts.archivedAt))).orderBy(asc(financialAccounts.createdAt));
    const flows = await this.db.select({
      accountId: transactions.accountId,
      total: sql<string>`COALESCE(SUM(CASE ${transactions.kind} WHEN 'income' THEN ${transactions.amountMinor} ELSE -${transactions.amountMinor} END), 0)`,
    }).from(transactions).where(eq(transactions.userId, u.id)).groupBy(transactions.accountId);
    const incoming = await this.db.select({
      accountId: transactions.transferAccountId,
      total: sql<string>`COALESCE(SUM(COALESCE(${transactions.transferAmountMinor}, ${transactions.amountMinor})), 0)`,
    }).from(transactions).where(and(eq(transactions.userId, u.id), eq(transactions.kind, 'transfer'))).groupBy(transactions.transferAccountId);
    const f = new Map(flows.map((r) => [r.accountId, Number(r.total)]));
    const inc = new Map(incoming.map((r) => [r.accountId, Number(r.total)]));
    return accs.map((a) => ({ id: a.id, name: a.name, type: a.type, currency: a.currency, balanceMinor: a.openingBalanceMinor + (f.get(a.id) ?? 0) + (inc.get(a.id) ?? 0) }));
  }

  async createAccount(u: AuthUser, b: AccountCreate): Promise<AccountDto> {
    let opening: number;
    try { opening = toMinor(b.openingBalance, b.currency); } catch (e) { throw new BadRequestException({ error: (e as Error).message }); }
    const [a] = await this.db.insert(financialAccounts).values({ userId: u.id, name: b.name, type: b.type, currency: b.currency, openingBalanceMinor: opening }).returning();
    return { id: a!.id, name: a!.name, type: a!.type, currency: a!.currency, balanceMinor: opening };
  }

  async archiveAccount(u: AuthUser, id: string): Promise<void> {
    const r = await this.db.update(financialAccounts).set({ archivedAt: new Date() }).where(and(eq(financialAccounts.id, id), eq(financialAccounts.userId, u.id))).returning({ id: financialAccounts.id });
    if (!r.length) throw new NotFoundException({ error: 'not_found' });
  }

  async categories(u: AuthUser): Promise<CategoryDto[]> {
    const rows = await this.db.select().from(categories).where(eq(categories.userId, u.id)).orderBy(asc(categories.kind), asc(categories.name));
    return rows.map((c) => ({ id: c.id, name: c.name, kind: c.kind, icon: c.icon }));
  }

  async createCategory(u: AuthUser, b: CategoryCreate): Promise<CategoryDto> {
    const [c] = await this.db.insert(categories).values({ userId: u.id, name: b.name, kind: b.kind, icon: b.icon ?? null }).onConflictDoNothing().returning();
    if (!c) throw new BadRequestException({ error: 'category_exists' });
    return { id: c.id, name: c.name, kind: c.kind, icon: c.icon };
  }

  async transactions(u: AuthUser, q: TxQuery): Promise<TransactionDto[]> {
    const conds = [eq(transactions.userId, u.id)];
    if (q.accountId) conds.push(eq(transactions.accountId, q.accountId));
    const rows = await this.db.select().from(transactions).where(and(...conds)).orderBy(desc(transactions.occurredAt), desc(transactions.createdAt)).limit(q.limit).offset(q.offset);
    return rows.map(toTxDto);
  }

  async createTransaction(u: AuthUser, b: TxCreate): Promise<TransactionDto> {
    const [acc] = await this.db.select().from(financialAccounts).where(and(eq(financialAccounts.id, b.accountId), eq(financialAccounts.userId, u.id), isNull(financialAccounts.archivedAt))).limit(1);
    if (!acc) throw new NotFoundException({ error: 'account_not_found' });
    if (b.categoryId) {
      const [cat] = await this.db.select().from(categories).where(and(eq(categories.id, b.categoryId), eq(categories.userId, u.id))).limit(1);
      if (!cat || cat.kind !== b.kind) throw new BadRequestException({ error: 'invalid_category' });
    }
    let amount: number;
    try { amount = toMinor(b.amount, acc.currency); } catch (e) { throw new BadRequestException({ error: (e as Error).message }); }
    if (amount <= 0) throw new BadRequestException({ error: 'invalid_amount' });
    const [t] = await this.db.insert(transactions).values({
      userId: u.id, accountId: acc.id, categoryId: b.categoryId ?? null, kind: b.kind, amountMinor: amount, currency: acc.currency,
      occurredAt: b.occurredAt ? new Date(b.occurredAt) : new Date(), note: b.note ?? null, merchant: b.merchant ?? null, source: 'manual',
    }).returning();
    return toTxDto(t!);
  }

  async deleteTransaction(u: AuthUser, id: string): Promise<void> {
    const r = await this.db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, u.id))).returning({ id: transactions.id });
    if (!r.length) throw new NotFoundException({ error: 'not_found' });
  }
}

@ApiTags('finance')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly svc: FinanceService) {}
  @Get('accounts') accounts(@CurrentUser() u: AuthUser) { return this.svc.accounts(u); }
  @Post('accounts') createAccount(@CurrentUser() u: AuthUser, @Body(new ZodPipe(accountCreateSchema)) b: AccountCreate) { return this.svc.createAccount(u, b); }
  @Delete('accounts/:id') @HttpCode(204) async archive(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { await this.svc.archiveAccount(u, id); }
  @Get('categories') categories(@CurrentUser() u: AuthUser) { return this.svc.categories(u); }
  @Post('categories') createCategory(@CurrentUser() u: AuthUser, @Body(new ZodPipe(categoryCreateSchema)) b: CategoryCreate) { return this.svc.createCategory(u, b); }
  @Get('transactions') transactions(@CurrentUser() u: AuthUser, @Query(new ZodPipe(txQuery)) q: TxQuery) { return this.svc.transactions(u, q); }
  @Post('transactions') createTx(@CurrentUser() u: AuthUser, @Body(new ZodPipe(transactionCreateSchema)) b: TxCreate) { return this.svc.createTransaction(u, b); }
  @Delete('transactions/:id') @HttpCode(204) async deleteTx(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { await this.svc.deleteTransaction(u, id); }
}

@Module({ providers: [FinanceService], controllers: [FinanceController], exports: [FinanceService] })
export class FinanceModule {}
