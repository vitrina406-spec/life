import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn, bigint, boolean, check, date, index, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';

/* ---------- enums ---------- */
export const roleEnum = pgEnum('user_role', ['user', 'support', 'admin']);
export const workspaceKindEnum = pgEnum('workspace_kind', ['personal', 'family', 'couple', 'team', 'friends', 'business']);
export const memberRoleEnum = pgEnum('member_role', ['owner', 'admin', 'member', 'viewer']);
export const taskStatusEnum = pgEnum('task_status', ['todo', 'doing', 'done', 'archived']);
export const accountTypeEnum = pgEnum('account_type', ['cash', 'card', 'bank', 'savings', 'other']);
export const categoryKindEnum = pgEnum('category_kind', ['income', 'expense']);
export const txKindEnum = pgEnum('tx_kind', ['income', 'expense', 'transfer']);
export const txSourceEnum = pgEnum('tx_source', ['manual', 'ai', 'import', 'receipt', 'recurring']);
export const budgetPeriodEnum = pgEnum('budget_period', ['week', 'month']);
export const goalKindEnum = pgEnum('goal_kind', ['finance', 'career', 'education', 'sport', 'personal', 'family', 'business']);
export const goalStatusEnum = pgEnum('goal_status', ['active', 'done', 'paused', 'archived']);
export const habitKindEnum = pgEnum('habit_kind', ['positive', 'negative']);
export const noteSourceEnum = pgEnum('note_source', ['manual', 'telegram_forward', 'voice', 'ai']);
export const reminderStatusEnum = pgEnum('reminder_status', ['pending', 'sent', 'cancelled', 'failed']);
export const aiRoleEnum = pgEnum('ai_role', ['user', 'assistant', 'tool', 'system']);
export const planEnum = pgEnum('plan', ['free', 'pro', 'family', 'business']);
export const subStatusEnum = pgEnum('subscription_status', ['active', 'cancelled', 'expired', 'refunded']);
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'paid', 'refunded', 'failed']);
export const referralStatusEnum = pgEnum('referral_status', ['pending', 'qualified', 'rewarded', 'rejected']);

const id = () => uuid('id').primaryKey().default(sql`gen_random_uuid()`);
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const createdAt = () => ts('created_at').notNull().defaultNow();
const updatedAt = () => ts('updated_at').notNull().defaultNow();
/** Деньги: целое число минимальных единиц (центы). Никаких float. */
const money = (name: string) => bigint(name, { mode: 'number' });

/* ---------- пользователи ---------- */
export const users = pgTable('users', {
  id: id(),
  telegramId: bigint('telegram_id', { mode: 'number' }).notNull(),
  username: text('username'),
  firstName: text('first_name'),
  lastName: text('last_name'),
  languageCode: text('language_code'),
  role: roleEnum('role').notNull().default('user'),
  createdAt: createdAt(),
  lastSeenAt: ts('last_seen_at'),
  deletedAt: ts('deleted_at'),
}, (t) => [uniqueIndex('users_telegram_id_uq').on(t.telegramId)]);

export const userSettings = pgTable('user_settings', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  language: text('language').notNull().default('en'),
  currency: text('currency').notNull().default('EUR'),
  timezone: text('timezone').notNull().default('UTC'),
  theme: text('theme').notNull().default('auto'),
  goals: text('goals').array().notNull().default(sql`'{}'::text[]`),
  modules: text('modules').array().notNull().default(sql`'{tasks,finance,notes}'::text[]`),
  notifications: jsonb('notifications').notNull().default(sql`'{"dailySummary":true,"reminders":true,"quietFrom":"22:00","quietTo":"08:00"}'::jsonb`),
  widgets: jsonb('widgets').notNull().default(sql`'{"order":["overview","tasks","finance","notes"],"hidden":[]}'::jsonb`),
  aiHistoryRetentionDays: integer('ai_history_retention_days').notNull().default(30),
  onboardingCompletedAt: ts('onboarding_completed_at'),
  updatedAt: updatedAt(),
});

/* ---------- пространства ---------- */
export const workspaces = pgTable('workspaces', {
  id: id(), name: text('name').notNull(), kind: workspaceKindEnum('kind').notNull().default('personal'),
  ownerId: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }), createdAt: createdAt(),
});
export const workspaceMembers = pgTable('workspace_members', {
  id: id(), workspaceId: uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), role: memberRoleEnum('role').notNull().default('member'), joinedAt: createdAt(),
}, (t) => [uniqueIndex('workspace_members_uq').on(t.workspaceId, t.userId), index('workspace_members_user_idx').on(t.userId)]);

/* ---------- задачи ---------- */
export const projects = pgTable('projects', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), color: text('color'), archivedAt: ts('archived_at'), createdAt: createdAt(),
}, (t) => [index('projects_user_idx').on(t.userId)]);

export const tags = pgTable('tags', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), name: text('name').notNull(),
}, (t) => [uniqueIndex('tags_user_name_uq').on(t.userId, t.name)]);

export const tasks = pgTable('tasks', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
  parentId: uuid('parent_id').references((): AnyPgColumn => tasks.id, { onDelete: 'cascade' }),
  title: text('title').notNull(), notes: text('notes'),
  status: taskStatusEnum('status').notNull().default('todo'),
  priority: smallint('priority').notNull().default(0),
  dueAt: ts('due_at'), completedAt: ts('completed_at'),
  recurrence: text('recurrence'), // RRULE, подключается на этапе 3
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [
  index('tasks_user_status_due_idx').on(t.userId, t.status, t.dueAt),
  index('tasks_user_completed_idx').on(t.userId, t.completedAt),
  check('tasks_priority_chk', sql`${t.priority} BETWEEN 0 AND 3`),
]);
export const taskChecklists = pgTable('task_checklists', {
  id: id(), taskId: uuid('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  text: text('text').notNull(), done: boolean('done').notNull().default(false), position: integer('position').notNull().default(0),
}, (t) => [index('task_checklists_task_idx').on(t.taskId)]);
export const taskTags = pgTable('task_tags', {
  taskId: uuid('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  tagId: uuid('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.taskId, t.tagId] })]);

/* ---------- финансы ---------- */
export const financialAccounts = pgTable('financial_accounts', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), type: accountTypeEnum('type').notNull().default('card'),
  currency: text('currency').notNull(), openingBalanceMinor: money('opening_balance_minor').notNull().default(0),
  archivedAt: ts('archived_at'), createdAt: createdAt(),
}, (t) => [index('accounts_user_idx').on(t.userId)]);

export const categories = pgTable('categories', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), kind: categoryKindEnum('kind').notNull(), icon: text('icon'), color: text('color'),
  parentId: uuid('parent_id').references((): AnyPgColumn => categories.id, { onDelete: 'set null' }),
}, (t) => [uniqueIndex('categories_user_kind_name_uq').on(t.userId, t.kind, t.name)]);

export const transactions = pgTable('transactions', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  accountId: uuid('account_id').notNull().references(() => financialAccounts.id, { onDelete: 'restrict' }),
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
  kind: txKindEnum('kind').notNull(), amountMinor: money('amount_minor').notNull(), currency: text('currency').notNull(),
  occurredAt: ts('occurred_at').notNull(), note: text('note'), merchant: text('merchant'),
  transferAccountId: uuid('transfer_account_id').references(() => financialAccounts.id, { onDelete: 'restrict' }),
  transferAmountMinor: money('transfer_amount_minor'),
  source: txSourceEnum('source').notNull().default('manual'),
  /** для импорта и защиты от дублей */
  externalId: text('external_id'),
  createdAt: createdAt(),
}, (t) => [
  index('tx_user_occurred_idx').on(t.userId, t.occurredAt),
  index('tx_account_idx').on(t.accountId),
  uniqueIndex('tx_user_external_uq').on(t.userId, t.externalId).where(sql`${t.externalId} IS NOT NULL`),
  check('tx_amount_positive_chk', sql`${t.amountMinor} > 0`),
]);

export const budgets = pgTable('budgets', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'cascade' }),
  currency: text('currency').notNull(), limitMinor: money('limit_minor').notNull(), period: budgetPeriodEnum('period').notNull().default('month'),
  createdAt: createdAt(),
}, (t) => [index('budgets_user_idx').on(t.userId), check('budgets_limit_chk', sql`${t.limitMinor} > 0`)]);

export const recurringTransactions = pgTable('recurring_transactions', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accountId: uuid('account_id').notNull().references(() => financialAccounts.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
  kind: txKindEnum('kind').notNull(), amountMinor: money('amount_minor').notNull(), currency: text('currency').notNull(),
  title: text('title').notNull(), rrule: text('rrule').notNull(), nextRunAt: ts('next_run_at').notNull(), active: boolean('active').notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index('recurring_next_idx').on(t.active, t.nextRunAt)]);

/* ---------- цели и привычки ---------- */
export const goals = pgTable('goals', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  title: text('title').notNull(), description: text('description'), kind: goalKindEnum('kind').notNull().default('personal'),
  targetValue: numeric('target_value', { precision: 20, scale: 4 }), currentValue: numeric('current_value', { precision: 20, scale: 4 }).default('0'),
  unit: text('unit'), dueOn: date('due_on'), status: goalStatusEnum('status').notNull().default('active'),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [index('goals_user_status_idx').on(t.userId, t.status)]);
export const goalMilestones = pgTable('goal_milestones', {
  id: id(), goalId: uuid('goal_id').notNull().references(() => goals.id, { onDelete: 'cascade' }),
  title: text('title').notNull(), doneAt: ts('done_at'), position: integer('position').notNull().default(0),
}, (t) => [index('goal_milestones_goal_idx').on(t.goalId)]);

export const habits = pgTable('habits', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), kind: habitKindEnum('kind').notNull().default('positive'),
  schedule: jsonb('schedule').notNull().default(sql`'{"type":"daily"}'::jsonb`), unit: text('unit'), target: numeric('target', { precision: 12, scale: 2 }),
  archivedAt: ts('archived_at'), createdAt: createdAt(),
}, (t) => [index('habits_user_idx').on(t.userId)]);
export const habitLogs = pgTable('habit_logs', {
  id: id(), habitId: uuid('habit_id').notNull().references(() => habits.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  loggedOn: date('logged_on').notNull(), value: numeric('value', { precision: 12, scale: 2 }).notNull().default('1'),
}, (t) => [uniqueIndex('habit_logs_day_uq').on(t.habitId, t.loggedOn), index('habit_logs_user_idx').on(t.userId, t.loggedOn)]);

/* ---------- заметки и файлы ---------- */
export const notes = pgTable('notes', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  title: text('title').notNull().default(''), body: text('body').notNull().default(''), folder: text('folder'),
  favorite: boolean('favorite').notNull().default(false), archivedAt: ts('archived_at'),
  source: noteSourceEnum('source').notNull().default('manual'),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [index('notes_user_updated_idx').on(t.userId, t.updatedAt)]);
export const noteTags = pgTable('note_tags', {
  noteId: uuid('note_id').notNull().references(() => notes.id, { onDelete: 'cascade' }),
  tagId: uuid('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.noteId, t.tagId] })]);
export const attachments = pgTable('attachments', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  ownerType: text('owner_type').notNull(), ownerId: uuid('owner_id').notNull(),
  storageKey: text('storage_key').notNull(), mime: text('mime').notNull(), sizeBytes: integer('size_bytes').notNull(), createdAt: createdAt(),
}, (t) => [index('attachments_owner_idx').on(t.ownerType, t.ownerId)]);

/* ---------- календарь и напоминания ---------- */
export const calendarEvents = pgTable('calendar_events', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  title: text('title').notNull(), startsAt: ts('starts_at').notNull(), endsAt: ts('ends_at'), allDay: boolean('all_day').notNull().default(false),
  timezone: text('timezone').notNull().default('UTC'), rrule: text('rrule'), location: text('location'), createdAt: createdAt(),
}, (t) => [index('events_user_start_idx').on(t.userId, t.startsAt)]);
export const reminders = pgTable('reminders', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'cascade' }),
  title: text('title').notNull(), remindAt: ts('remind_at').notNull(), status: reminderStatusEnum('status').notNull().default('pending'),
  /** защита от повторной отправки */
  dedupeKey: text('dedupe_key'), createdAt: createdAt(),
}, (t) => [index('reminders_due_idx').on(t.status, t.remindAt), uniqueIndex('reminders_dedupe_uq').on(t.userId, t.dedupeKey).where(sql`${t.dedupeKey} IS NOT NULL`)]);

/* ---------- AI ---------- */
export const aiConversations = pgTable('ai_conversations', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), title: text('title'), createdAt: createdAt(),
}, (t) => [index('ai_conv_user_idx').on(t.userId)]);
export const aiMessages = pgTable('ai_messages', {
  id: id(), conversationId: uuid('conversation_id').notNull().references(() => aiConversations.id, { onDelete: 'cascade' }),
  role: aiRoleEnum('role').notNull(), content: text('content').notNull(), toolCalls: jsonb('tool_calls'), createdAt: createdAt(),
}, (t) => [index('ai_msg_conv_idx').on(t.conversationId, t.createdAt)]);
export const aiUsage = pgTable('ai_usage', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(), model: text('model').notNull(),
  inputTokens: integer('input_tokens').notNull().default(0), outputTokens: integer('output_tokens').notNull().default(0),
  costMicros: bigint('cost_micros', { mode: 'number' }).notNull().default(0), createdAt: createdAt(),
}, (t) => [index('ai_usage_user_idx').on(t.userId, t.createdAt)]);

/* ---------- монетизация ---------- */
export const subscriptions = pgTable('subscriptions', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  plan: planEnum('plan').notNull().default('free'), status: subStatusEnum('status').notNull().default('active'),
  currentPeriodEnd: ts('current_period_end'), cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false), createdAt: createdAt(),
}, (t) => [index('subs_user_idx').on(t.userId)]);
export const payments = pgTable('payments', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull().default('telegram_stars'),
  /** идемпотентность: один платёж Telegram обрабатывается один раз */
  providerChargeId: text('provider_charge_id').notNull(), plan: planEnum('plan').notNull(), amountStars: integer('amount_stars').notNull(),
  status: paymentStatusEnum('status').notNull().default('pending'), createdAt: createdAt(),
}, (t) => [uniqueIndex('payments_charge_uq').on(t.provider, t.providerChargeId)]);
export const referrals = pgTable('referrals', {
  id: id(), referrerId: uuid('referrer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  referredId: uuid('referred_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: referralStatusEnum('status').notNull().default('pending'), createdAt: createdAt(),
}, (t) => [uniqueIndex('referrals_referred_uq').on(t.referredId), check('referrals_self_chk', sql`${t.referrerId} <> ${t.referredId}`)]);

/* ---------- сервисные ---------- */
export const notifications = pgTable('notifications', {
  id: id(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(), payload: jsonb('payload').notNull().default(sql`'{}'::jsonb`), sentAt: ts('sent_at'), readAt: ts('read_at'), createdAt: createdAt(),
}, (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)]);
export const auditLogs = pgTable('audit_logs', {
  id: id(), actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(), entityType: text('entity_type'), entityId: text('entity_id'), meta: jsonb('meta'), createdAt: createdAt(),
}, (t) => [index('audit_actor_idx').on(t.actorId, t.createdAt)]);
export const featureFlags = pgTable('feature_flags', {
  key: text('key').primaryKey(), enabled: boolean('enabled').notNull().default(false), rolloutPercent: integer('rollout_percent').notNull().default(100),
  description: text('description'), updatedAt: updatedAt(),
});
