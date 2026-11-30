import { motion } from 'framer-motion';
import clsx from 'clsx';
import type { TaskDto } from '@life/types';
import { formatDate } from '@life/i18n';
import { useUpdateTask } from '../lib/queries';
import { haptic } from '../lib/telegram';
import { useT } from '../lib/i18n';
import { useUI } from '../store/ui';

const PRIO_DOT = ['', 'bg-muted', 'bg-warn', 'bg-danger'];

export function CheckButton({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  return (
    <button aria-label={label} aria-pressed={done} onClick={() => { haptic(done ? 'tap' : 'success'); onToggle(); }}
      className={clsx('relative flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-200', done ? 'border-hl bg-hl' : 'border-ink/30')}>
      <motion.svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-onhl" initial={false} animate={{ opacity: done ? 1 : 0, scale: done ? 1 : 0.6 }} transition={{ type: 'spring', stiffness: 520, damping: 22 }}>
        <motion.path d="M3 8.5 6.5 12 13 4.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: done ? 1 : 0 }} transition={{ duration: 0.28, ease: 'easeOut' }} />
      </motion.svg>
    </button>
  );
}

export function TaskRow({ task, tz, compact = false }: { task: TaskDto; tz: string; compact?: boolean }) {
  const upd = useUpdateTask();
  const { lang, t, list } = useT();
  const openSheet = useUI((s) => s.openSheet);
  const done = task.status === 'done';
  const overdue = !done && !!task.dueAt && new Date(task.dueAt) < new Date();
  const when = task.dueAt ? formatDate(task.dueAt, lang, tz, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <motion.div layout transition={{ type: 'spring', stiffness: 420, damping: 38 }}
      className={clsx('flex items-center gap-3 rounded-[22px] bg-card shadow-soft', compact ? 'px-3 py-2' : 'px-3.5 py-3')}>
      <CheckButton done={done} label={done ? t('common.cancel') : t('common.done')} onToggle={() => upd.mutate({ id: task.id, body: { done: !done } })} />
      <button className="min-w-0 flex-1 py-0.5 text-left" onClick={() => openSheet({ kind: 'task', task })}>
        <p className={clsx('truncate text-[15px] font-semibold transition-[color,opacity] duration-300', done && 'text-muted line-through decoration-hl decoration-2')}>{task.title}</p>
        <p className="mt-0.5 flex min-w-0 items-center gap-2 text-xs">
          {task.priority > 0 && <span className="flex items-center gap-1.5 text-muted"><i className={clsx('h-1.5 w-1.5 rounded-full', PRIO_DOT[task.priority])} />{list('tasks.priorities')[task.priority]}</span>}
          {when && <span className={clsx('num truncate', overdue ? 'font-bold text-danger' : 'text-muted')}>{overdue ? `${t('tasks.overdue')} · ` : ''}{when}</span>}
        </p>
      </button>
    </motion.div>
  );
}
