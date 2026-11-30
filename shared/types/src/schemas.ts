import { z } from 'zod';
import { isValidTimezone, normalizeTimezone } from './time';

export const LANGUAGES = ['ru', 'en', 'de', 'uk'] as const;
export type Language = (typeof LANGUAGES)[number];
export const MODULES = ['tasks', 'finance', 'notes', 'goals', 'habits', 'calendar'] as const;
export type ModuleKey = (typeof MODULES)[number];
export const USE_GOALS = ['productivity', 'finance', 'habits', 'ideas', 'family', 'business'] as const;

export const languageSchema = z.enum(LANGUAGES);
export const currencySchema = z.string().regex(/^[A-Za-z]{3}$/).transform((s) => s.toUpperCase());
export const timezoneSchema = z.string().transform(normalizeTimezone).refine(isValidTimezone, 'invalid_timezone');

export const widgetKeys = ['overview', 'tasks', 'finance', 'notes'] as const;
export type WidgetKey = (typeof widgetKeys)[number];

export const notificationsSchema = z.object({
  dailySummary: z.boolean(),
  reminders: z.boolean(),
  quietFrom: z.string().regex(/^\d{2}:\d{2}$/),
  quietTo: z.string().regex(/^\d{2}:\d{2}$/),
});
export type NotificationSettings = z.infer<typeof notificationsSchema>;

export const settingsUpdateSchema = z.object({
  language: languageSchema.optional(),
  currency: currencySchema.optional(),
  timezone: timezoneSchema.optional(),
  theme: z.enum(['auto', 'light', 'dark']).optional(),
  goals: z.array(z.enum(USE_GOALS)).max(6).optional(),
  modules: z.array(z.enum(MODULES)).max(6).optional(),
  notifications: notificationsSchema.optional(),
  widgets: z.object({ order: z.array(z.enum(widgetKeys)), hidden: z.array(z.enum(widgetKeys)) }).optional(),
  completeOnboarding: z.boolean().optional(),
});
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;

export interface SettingsDto {
  language: Language; currency: string; timezone: string; theme: 'auto' | 'light' | 'dark';
  goals: string[]; modules: ModuleKey[]; notifications: NotificationSettings;
  widgets: { order: WidgetKey[]; hidden: WidgetKey[] };
  onboardingCompleted: boolean;
}
export interface MeDto {
  id: string; telegramId: number; firstName: string | null; username: string | null;
  settings: SettingsDto; flags: Record<string, boolean>;
}

/* ---- задачи ---- */
export const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(300),
  notes: z.string().max(5000).optional(),
  priority: z.number().int().min(0).max(3).default(0),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
});
export const taskUpdateSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  notes: z.string().max(5000).nullable().optional(),
  priority: z.number().int().min(0).max(3).optional(),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  done: z.boolean().optional(),
  archived: z.boolean().optional(),
});
export type TaskCreate = z.infer<typeof taskCreateSchema>;
export type TaskUpdate = z.infer<typeof taskUpdateSchema>;
export interface TaskDto {
  id: string; title: string; notes: string | null; priority: number; dueAt: string | null;
  status: 'todo' | 'doing' | 'done' | 'archived'; completedAt: string | null; createdAt: string;
}

/* ---- заметки ---- */
export const noteCreateSchema = z.object({
  title: z.string().trim().max(200).default(''),
  body: z.string().max(50000).default(''),
  favorite: z.boolean().optional(),
});
export const noteUpdateSchema = z.object({
  title: z.string().trim().max(200).optional(),
  body: z.string().max(50000).optional(),
  favorite: z.boolean().optional(),
  archived: z.boolean().optional(),
});
export interface NoteDto { id: string; title: string; body: string; favorite: boolean; createdAt: string; updatedAt: string }

/* ---- финансы ---- */
export const accountCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(['cash', 'card', 'bank', 'savings', 'other']).default('card'),
  currency: currencySchema,
  openingBalance: z.string().regex(/^-?[\d\s.,]+$/).default('0'),
});
export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(['income', 'expense']),
  icon: z.string().max(8).optional(),
});
export const transactionCreateSchema = z.object({
  accountId: z.string().uuid(),
  kind: z.enum(['income', 'expense']),
  amount: z.string().regex(/^[\d\s.,]+$/, 'invalid_amount'),
  categoryId: z.string().uuid().nullable().optional(),
  occurredAt: z.string().datetime({ offset: true }).optional(),
  note: z.string().max(500).optional(),
  merchant: z.string().max(120).optional(),
});
export interface AccountDto { id: string; name: string; type: string; currency: string; balanceMinor: number }
export interface CategoryDto { id: string; name: string; kind: 'income' | 'expense'; icon: string | null }
export interface TransactionDto {
  id: string; accountId: string; categoryId: string | null; kind: 'income' | 'expense' | 'transfer';
  amountMinor: number; currency: string; occurredAt: string; note: string | null; merchant: string | null;
}

/* ---- Dashboard / аналитика ---- */
export interface DashboardDto {
  date: string; timezone: string;
  tasks: { today: TaskDto[]; overdueCount: number; doneTodayCount: number; openTotal: number };
  finance: {
    currency: string;
    balances: { currency: string; totalMinor: number }[];
    monthIncomeMinor: number; monthExpenseMinor: number;
    accountsCount: number;
  };
  recentNotes: NoteDto[];
}
export interface FinanceAnalyticsDto {
  currency: string; from: string; to: string;
  incomeMinor: number; expenseMinor: number;
  byCategory: { categoryId: string | null; name: string; expenseMinor: number }[];
  byDay: { date: string; incomeMinor: number; expenseMinor: number }[];
}
export interface TaskStatsDto { from: string; to: string; completed: number; created: number; overdue: number; byDay: { date: string; completed: number }[] }
