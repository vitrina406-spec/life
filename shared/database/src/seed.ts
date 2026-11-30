import type { Db } from './client';
import { featureFlags } from './schema';

/** Флаги модулей. Незавершённые модули скрыты (false) до готовности. */
export const DEFAULT_FLAGS: { key: string; enabled: boolean; description: string }[] = [
  { key: 'module.tasks', enabled: true, description: 'Задачи' },
  { key: 'module.notes', enabled: true, description: 'Заметки' },
  { key: 'module.finance', enabled: true, description: 'Финансы' },
  { key: 'module.goals', enabled: false, description: 'Цели (этап 3)' },
  { key: 'module.habits', enabled: false, description: 'Привычки (этап 3)' },
  { key: 'module.calendar', enabled: false, description: 'Календарь (этап 3)' },
  { key: 'feature.ai', enabled: false, description: 'AI-ассистент (этап 2)' },
  { key: 'feature.payments', enabled: false, description: 'Подписки и Telegram Stars (этап 4)' },
  { key: 'feature.workspaces', enabled: false, description: 'Совместные пространства (этап 5)' },
];

/** Идемпотентно создаёт флаги (не перезаписывает значения, изменённые администратором). */
export async function ensureFeatureFlags(db: Db): Promise<void> {
  for (const f of DEFAULT_FLAGS) {
    await db.insert(featureFlags).values(f).onConflictDoNothing({ target: featureFlags.key });
  }
}
