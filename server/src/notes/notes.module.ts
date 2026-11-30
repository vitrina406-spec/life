import { Body, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { and, desc, eq, isNull, notes, or, sql, type Db } from '@life/database';
import { noteCreateSchema, noteUpdateSchema, type NoteDto } from '@life/types';
import { DB } from '../db/db.module';
import { AuthGuard, CurrentUser, type AuthUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';

const listQuery = z.object({ q: z.string().max(100).optional(), limit: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).default(0) });
type ListQuery = z.infer<typeof listQuery>;
type Create = z.infer<typeof noteCreateSchema>;
type Update = z.infer<typeof noteUpdateSchema>;

export const toNoteDto = (n: typeof notes.$inferSelect): NoteDto => ({
  id: n.id, title: n.title, body: n.body, favorite: n.favorite, createdAt: n.createdAt.toISOString(), updatedAt: n.updatedAt.toISOString(),
});
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

@Injectable()
export class NotesService {
  constructor(@Inject(DB) private readonly db: Db) {}
  async list(u: AuthUser, q: ListQuery): Promise<NoteDto[]> {
    const conds = [eq(notes.userId, u.id), isNull(notes.archivedAt)];
    if (q.q?.trim()) {
      const like = `%${escapeLike(q.q.trim())}%`;
      conds.push(or(sql`${notes.title} ILIKE ${like}`, sql`${notes.body} ILIKE ${like}`)!);
    }
    const rows = await this.db.select().from(notes).where(and(...conds)).orderBy(desc(notes.favorite), desc(notes.updatedAt)).limit(q.limit).offset(q.offset);
    return rows.map(toNoteDto);
  }
  async create(u: AuthUser, b: Create): Promise<NoteDto> {
    const [r] = await this.db.insert(notes).values({ userId: u.id, title: b.title, body: b.body, favorite: b.favorite ?? false }).returning();
    return toNoteDto(r!);
  }
  async update(u: AuthUser, id: string, b: Update): Promise<NoteDto> {
    const set: Partial<typeof notes.$inferInsert> = { updatedAt: new Date() };
    if (b.title !== undefined) set.title = b.title;
    if (b.body !== undefined) set.body = b.body;
    if (b.favorite !== undefined) set.favorite = b.favorite;
    if (b.archived !== undefined) set.archivedAt = b.archived ? new Date() : null;
    const [r] = await this.db.update(notes).set(set).where(and(eq(notes.id, id), eq(notes.userId, u.id))).returning();
    if (!r) throw new NotFoundException({ error: 'not_found' });
    return toNoteDto(r);
  }
  async remove(u: AuthUser, id: string): Promise<void> {
    const r = await this.db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, u.id))).returning({ id: notes.id });
    if (!r.length) throw new NotFoundException({ error: 'not_found' });
  }
}

@ApiTags('notes')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('notes')
export class NotesController {
  constructor(private readonly svc: NotesService) {}
  @Get() list(@CurrentUser() u: AuthUser, @Query(new ZodPipe(listQuery)) q: ListQuery) { return this.svc.list(u, q); }
  @Post() create(@CurrentUser() u: AuthUser, @Body(new ZodPipe(noteCreateSchema)) b: Create) { return this.svc.create(u, b); }
  @Patch(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(noteUpdateSchema)) b: Update) { return this.svc.update(u, id, b); }
  @Delete(':id') @HttpCode(204) async remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { await this.svc.remove(u, id); }
}

@Module({ providers: [NotesService], controllers: [NotesController], exports: [NotesService] })
export class NotesModule {}
