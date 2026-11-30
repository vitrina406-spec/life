import { eq, userSettings, type Db } from '@life/database';
import type { Language, ModuleKey, NotificationSettings, SettingsDto, WidgetKey } from '@life/types';

type Row = typeof userSettings.$inferSelect;
export function toSettingsDto(r: Row): SettingsDto {
  return {
    language: r.language as Language, currency: r.currency, timezone: r.timezone, theme: r.theme as SettingsDto['theme'],
    goals: r.goals, modules: r.modules as ModuleKey[], notifications: r.notifications as NotificationSettings,
    widgets: r.widgets as { order: WidgetKey[]; hidden: WidgetKey[] }, onboardingCompleted: !!r.onboardingCompletedAt,
  };
}
export async function loadSettings(db: Db, userId: string): Promise<Row> {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  if (!row) throw new Error('settings_missing');
  return row;
}
