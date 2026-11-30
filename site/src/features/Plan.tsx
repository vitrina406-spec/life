import { useMemo, useState } from 'react';
import { Plus, Search, Star } from 'lucide-react';
import clsx from 'clsx';
import type { MeDto, TaskDto } from '@life/types';
import { formatDate } from '@life/i18n';
import { CheckSculpt, PaperStack } from '../art/objects';
import { Button, Chip, EmptyState, ErrorState, Segmented, Skeleton, TextInput } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { useNotes, useTasks } from '../lib/queries';
import { useT } from '../lib/i18n';
import { useUI } from '../store/ui';
import { haptic } from '../lib/telegram';

const FILTERS = ['open', 'today', 'done', 'all'] as const;

/** Локальная дата (YYYY-MM-DD) момента в часовом поясе пользователя. */
const dayKey = (d: Date | string, tz: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));

function WeekStrip({ tasks, tz, selected, onSelect }: { tasks: TaskDto[]; tz: string; selected: string | null; onSelect: (k: string | null) => void }) {
  const { lang } = useT();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(Date.now() + i * 864e5)), []);
  const counts = useMemo(() => { const m = new Map<string, number>(); for (const x of tasks) if (x.dueAt && x.status !== 'done') { const k = dayKey(x.dueAt, tz); m.set(k, (m.get(k) ?? 0) + 1); } return m; }, [tasks, tz]);
  const today = dayKey(new Date(), tz);
  return (
    <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="week">
      {days.map((d) => {
        const k = dayKey(d, tz); const on = selected === k; const n = counts.get(k) ?? 0;
        return (
          <button key={k} onClick={() => { haptic('select'); onSelect(on ? null : k); }} aria-pressed={on}
            className={clsx('flex min-h-[68px] flex-col items-center justify-between rounded-[20px] py-2.5 transition active:scale-95', on ? 'bg-hl text-onhl' : 'bg-card text-ink shadow-soft')}>
            <span className={clsx('caption !text-current', on ? 'opacity-70' : 'opacity-60')}>{formatDate(d, lang, tz, { weekday: 'short' })}</span>
            <span className={clsx('num text-[19px] font-semibold leading-none', k === today && !on && 'text-income')}>{formatDate(d, lang, tz, { day: 'numeric' })}</span>
            <span className={clsx('h-1.5 w-1.5 rounded-full', n ? (on ? 'bg-onhl' : 'bg-hl') : 'bg-transparent')} aria-label={n ? String(n) : undefined} />
          </button>
        );
      })}
    </div>
  );
}

function Tasks({ tz }: { tz: string }) {
  const { t } = useT();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('open');
  const [day, setDay] = useState<string | null>(null);
  const all = useTasks('all');
  const list = useTasks(filter);
  const openSheet = useUI((s) => s.openSheet);
  const data = useMemo(() => (day ? (all.data ?? []).filter((x) => x.dueAt && dayKey(x.dueAt, tz) === day) : list.data), [day, all.data, list.data, tz]);
  const loading = day ? all.isLoading : list.isLoading;
  const error = day ? all.isError : list.isError;
  return (
    <div className="space-y-4">
      <WeekStrip tasks={all.data ?? []} tz={tz} selected={day} onSelect={setDay} />
      {!day && <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">{FILTERS.map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{t(`tasks.filters.${f}` as never)}</Chip>)}</div>}
      {loading && <><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></>}
      {error && <ErrorState onRetry={() => (day ? all.refetch() : list.refetch())} />}
      {data && data.length === 0 && <EmptyState art={<CheckSculpt />} title={t('tasks.empty')} hint={t('tasks.emptyHint')} action={<Button onClick={() => openSheet({ kind: 'quick', initial: 'task' })}><Plus size={18} />{t('tasks.add')}</Button>} />}
      <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">{data?.map((x) => <TaskRow key={x.id} task={x} tz={tz} />)}</div>
    </div>
  );
}

function Notes({ tz }: { tz: string }) {
  const { t, lang } = useT();
  const [q, setQ] = useState('');
  const { data, isLoading, isError, refetch } = useNotes(q);
  const openSheet = useUI((s) => s.openSheet);
  return (
    <div className="space-y-4">
      <div className="relative"><Search size={18} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-muted" /><TextInput className="!rounded-full !pl-12" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {isLoading && <><Skeleton className="h-24" /><Skeleton className="h-24" /></>}
      {isError && <ErrorState onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState art={<PaperStack />} title={t('notes.empty')} action={q ? undefined : <Button onClick={() => openSheet({ kind: 'quick', initial: 'note' })}><Plus size={18} />{t('notes.add')}</Button>} />}
      <div className="columns-1 gap-3 sm:columns-2 lg:columns-3 [&>*]:mb-3">
        {data?.map((n, i) => (
          <button key={n.id} onClick={() => openSheet({ kind: 'note', note: n })}
            className={clsx('block w-full break-inside-avoid p-5 text-left transition active:scale-[.98]', i % 4 === 0 ? 'rounded-[36px_20px_36px_20px] bg-inverse text-oninverse' : i % 4 === 2 ? 'rounded-[20px_36px_20px_36px] bg-card shadow-soft' : 'rounded-[28px] bg-card shadow-soft')}>
            <span className="flex items-start gap-2"><span className="min-w-0 flex-1 text-[17px] font-bold leading-snug [overflow-wrap:anywhere]">{n.title || n.body.slice(0, 48)}</span>{n.favorite && <Star size={15} className="mt-1 shrink-0 fill-hl text-hl" />}</span>
            {n.title && <span className="mt-1.5 line-clamp-4 block text-[13px] opacity-70 [overflow-wrap:anywhere]">{n.body}</span>}
            <span className="caption mt-3 block !text-current opacity-50">{formatDate(n.updatedAt, lang, tz, { day: 'numeric', month: 'short' })}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Plan({ me }: { me: MeDto }) {
  const { t, lang } = useT();
  const { planView, setPlanView } = useUI();
  const mods = me.settings.modules;
  const tz = me.settings.timezone;
  const views = [...(mods.includes('tasks') ? [{ value: 'tasks' as const, label: t('tasks.title') }] : []), ...(mods.includes('notes') ? [{ value: 'notes' as const, label: t('notes.title') }] : [])];
  const view = views.some((v) => v.value === planView) ? planView : views[0]?.value;
  const now = new Date();
  return (
    <div className="space-y-5 pt-4 lg:pt-10">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="caption first-letter:uppercase">{formatDate(now, lang, tz, { weekday: 'long' })}</p>
          <h1 className="display display-headline mt-1 first-letter:uppercase">{formatDate(now, lang, tz, { day: 'numeric', month: 'long' })}</h1>
        </div>
      </header>
      {views.length === 0 && <EmptyState art={<CheckSculpt />} title={t('tasks.empty')} />}
      {views.length > 1 && <div className="lg:max-w-sm"><Segmented label="plan" value={view!} onChange={setPlanView} options={views} /></div>}
      {view === 'tasks' && <Tasks tz={tz} />}
      {view === 'notes' && <Notes tz={tz} />}
    </div>
  );
}
