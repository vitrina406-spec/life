import { Body, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { and, asc, desc, eq, gte, inArray, lt, or, sql, tasks, type Db } from '@life/database';
import { dayBounds, taskCreateSchema, taskUpdateSchema, type TaskCreate, type TaskDto, type TaskUpdate } from '@life/types';
import { DB } from '../db/db.module';
import { AuthGuard, CurrentUser, type AuthUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { loadSettings } from '../common/settings';

const listQuery = z.object({
  filter: z.enum(['open', 'today', 'done', 'all']).default('open'),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});
type ListQuery = z.infer<typeof listQuery>;

export const toTaskDto = (t: typeof tasks.$inferSelect): TaskDto => ({
  id: t.id, title: t.title, notes: t.notes, priority: t.priority, dueAt: t.dueAt?.toISOString() ?? null,
  status: t.status, completedAt: t.completedAt?.toISOString() ?? null, createdAt: t.createdAt.toISOString(),
});

@Injectable()
export class TasksService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(u: AuthUser, q: ListQuery): Promise<TaskDto[]> {
    const own = eq(tasks.userId, u.id);
    let where;
    if (q.filter === 'open') where = and(own, inArray(tasks.status, ['todo', 'doing']));
    else if (q.filter === 'done') where = and(own, eq(tasks.status, 'done'));
    else if (q.filter === 'today') {
      const { tz } = { tz: (await loadSettings(this.db, u.id)).timezone };
      const b = dayBounds(new Date(), tz);
      where = and(own, inArray(tasks.status, ['todo', 'doing']), or(and(gte(tasks.dueAt, b.start), lt(tasks.dueAt, b.end)), lt(tasks.dueAt, b.start)));
    } else where = and(own, sql`${tasks.status} <> 'archived'`);
    const rows = await this.db.select().from(tasks).where(where)
      .orderBy(q.filter === 'done' ? desc(tasks.completedAt) : sql`${tasks.dueAt} ASC NULLS LAST`, desc(tasks.priority), asc(tasks.createdAt))
      .limit(q.limit).offset(q.offset);
    return rows.map(toTaskDto);
  }

  async create(u: AuthUser, b: TaskCreate): Promise<TaskDto> {
    const [row] = await this.db.insert(tasks).values({
      userId: u.id, title: b.title, notes: b.notes ?? null, priority: b.priority, dueAt: b.dueAt ? new Date(b.dueAt) : null,
    }).returning();
    return toTaskDto(row!);
  }

  async update(u: AuthUser, id: string, b: TaskUpdate): Promise<TaskDto> {
    const set: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };
    if (b.title !== undefined) set.title = b.title;
    if (b.notes !== undefined) set.notes = b.notes;
    if (b.priority !== undefined) set.priority = b.priority;
    if (b.dueAt !== undefined) set.dueAt = b.dueAt ? new Date(b.dueAt) : null;
    if (b.done === true) { set.status = 'done'; set.completedAt = new Date(); }
    if (b.done === false) { set.status = 'todo'; set.completedAt = null; }
    if (b.archived === true) set.status = 'archived';
    // фильтр по userId гарантирует изоляцию данных
    const [row] = await this.db.update(tasks).set(set).where(and(eq(tasks.id, id), eq(tasks.userId, u.id))).returning();
    if (!row) throw new NotFoundException({ error: 'not_found' });
    return toTaskDto(row);
  }

  async remove(u: AuthUser, id: string): Promise<void> {
    const r = await this.db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, u.id))).returning({ id: tasks.id });
    if (!r.length) throw new NotFoundException({ error: 'not_found' });
  }
}

@ApiTags('tasks')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly svc: TasksService) {}
  @Get() list(@CurrentUser() u: AuthUser, @Query(new ZodPipe(listQuery)) q: ListQuery) { return this.svc.list(u, q); }
  @Post() create(@CurrentUser() u: AuthUser, @Body(new ZodPipe(taskCreateSchema)) b: TaskCreate) { return this.svc.create(u, b); }
  @Patch(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(taskUpdateSchema)) b: TaskUpdate) { return this.svc.update(u, id, b); }
  @Delete(':id') @HttpCode(204) async remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { await this.svc.remove(u, id); }
}

@Module({ providers: [TasksService], controllers: [TasksController], exports: [TasksService] })
export class TasksModule {}
