import { ArrowUpRight, ListTodo, Plus, Wallet } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import type { MeDto, WidgetKey } from '@life/types';
import { formatDate } from '@life/i18n';
import { LifeSphere, CoinStack, CheckSculpt, PaperStack, LogoMark } from '../art/objects';
import { Avatar } from '../components/Avatar';
import { Button, Card, EmptyState, ErrorState, SectionHeading, Skeleton } from '../components/ui';
import { Money, Ring } from '../components/widgets';
import { TaskRow } from '../components/TaskRow';
import { useDashboard } from '../lib/queries';
import { useT } from '../lib/i18n';
import { greetingKey, localHour } from '../lib/format';
import { useUI } from '../store/ui';

export function Home({ me }: { me: MeDto }) {
  const { t, lang } = useT();
  const { data, isLoading, isError, refetch } = useDashboard();
  const { openSheet, setTab, setPlanView } = useUI();
  const tz = me.settings.timezone;
  const name = me.firstName ?? '';
  const hidden = new Set(me.settings.widgets.hidden);
  const enabled = (m: string) => me.settings.modules.includes(m as never);
  const orderOf = (k: WidgetKey) => me.settings.widgets.order.indexOf(k);
  // порядок виджетов из настроек действует на mobile; на desktop раскладка фиксирована (bento 12 колонок)
  const slot = (k: WidgetKey): CSSProperties => ({ ['--o' as string]: orderOf(k) } as CSSProperties);

  const done = data?.tasks.doneTodayCount ?? 0;
  const left = data?.tasks.today.length ?? 0;
  const pct = done + left === 0 ? 0 : (done / (done + left)) * 100;

  const widgets: Record<WidgetKey, () => ReactNode> = {
    overview: () => data && (
      <Card key="overview" tone="lime" style={slot('overview')} className="col-span-1 overflow-hidden rounded-[44px_28px_44px_28px] p-5 max-lg:[order:var(--o)] lg:col-span-5 lg:col-start-8 lg:row-start-2 xl:col-span-3 xl:col-start-1">
        <p className="caption !text-onhl/70">{t('home.doneToday')}</p>
        <div className="mt-3 flex justify-center"><Ring value={pct} size={128} stroke={11}><span className="num text-[34px] font-extralight leading-none tracking-[-0.04em]">{Math.round(pct)}<span className="text-base">%</span></span></Ring></div>
        <p className="num mt-3 text-center text-[13px] font-semibold">{done} {t('tasks.of')} {done + left}{data.tasks.overdueCount > 0 ? ` · ${data.tasks.overdueCount} ${t('tasks.overdue').toLowerCase()}` : ''}</p>
      </Card>
    ),
    finance: () => enabled('finance') && data && (
      <Card key="finance" style={slot('finance')} className="col-span-2 min-h-[210px] overflow-hidden max-lg:[order:var(--o)] lg:col-span-7 lg:col-start-1 lg:row-start-2 xl:col-span-4 xl:col-start-9 xl:row-start-1">
        {data.finance.accountsCount === 0 ? (
          <div className="p-5"><EmptyState art={<CoinStack />} title={t('home.noAccounts')} action={<Button onClick={() => openSheet({ kind: 'account' })}><Plus size={18} />{t('home.addAccount')}</Button>} /></div>
        ) : (
          <button onClick={() => setTab('finance')} className="relative block h-full w-full p-5 text-left">
            <p className="caption">{t('finance.totalBalance')}</p>
            <div className="mt-2 space-y-1">{data.finance.balances.map((b) => <div key={b.currency}><Money minor={b.totalMinor} currency={b.currency} className="lg:!text-[clamp(2.1rem,2.7vw,3.3rem)]" /></div>)}</div>
            <div className="mt-6 grid max-w-[260px] grid-cols-2 gap-4 border-t border-line pt-3">
              <div><p className="caption">{t('home.monthIncome')}</p><Money minor={data.finance.monthIncomeMinor} currency={data.finance.currency} size="lead" /></div>
              <div><p className="caption">{t('home.monthExpenses')}</p><Money minor={data.finance.monthExpenseMinor} currency={data.finance.currency} size="lead" /></div>
            </div>
            <CoinStack aria-hidden className="pointer-events-none absolute -bottom-6 -right-6 h-[150px] w-[150px] opacity-95" />
            <ArrowUpRight size={20} className="absolute right-4 top-4 text-muted" aria-hidden />
          </button>
        )}
      </Card>
    ),
    tasks: () => enabled('tasks') && data && (
      <section key="tasks" style={slot('tasks')} className="col-span-2 space-y-3 max-lg:[order:var(--o)] lg:col-span-7 lg:col-start-1 lg:row-start-3 xl:col-span-5 xl:col-start-4 xl:row-start-2">
        <div className="relative">
          <div className="pr-16"><SectionHeading title={t('home.tasksToday')} aside={left ? String(left) : undefined} /></div>
          <CheckSculpt aria-hidden className="pointer-events-none absolute -top-5 right-0 h-[74px] w-[74px] -rotate-6" />
        </div>
        {data.tasks.today.length === 0
          ? <Card tone="flat"><EmptyState icon={<ListTodo size={22} />} title={t('home.emptyTasks')} hint={t('home.emptyTasksHint')} /></Card>
          : <div className="space-y-2">{data.tasks.today.map((x) => <TaskRow key={x.id} task={x} tz={tz} />)}</div>}
      </section>
    ),
    notes: () => enabled('notes') && data && (
      <Card key="notes" style={slot('notes')} className="col-span-1 flex min-h-[188px] flex-col overflow-hidden rounded-[28px_44px_28px_44px] max-lg:[order:var(--o)] lg:col-span-5 lg:col-start-8 lg:row-start-3 xl:col-span-4 xl:col-start-9 xl:row-start-2">
        <button className="relative flex h-full flex-1 flex-col p-5 text-left" onClick={() => { setPlanView('notes'); setTab('plan'); }}>
          <p className="caption">{t('home.recentNotes')}</p>
          {data.recentNotes[0]
            ? <><p className="mt-2 line-clamp-3 pr-12 text-[17px] font-bold leading-snug">{data.recentNotes[0].title || data.recentNotes[0].body}</p>
                {data.recentNotes[0].title && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{data.recentNotes[0].body}</p>}</>
            : <p className="mt-2 text-[15px] text-muted">{t('home.emptyNotes')}</p>}
          <PaperStack aria-hidden className="pointer-events-none absolute -bottom-5 -right-5 h-[96px] w-[96px]" />
        </button>
      </Card>
    ),
  };

  return (
    <div className="pt-4 lg:pt-10">
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2 lg:hidden"><LogoMark size={26} /><span className="display text-[24px]">LIFE</span></div>
        <div className="hidden lg:block">
          <p className="caption">{formatDate(new Date(), lang, tz, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <p className="text-[18px] font-semibold">{t(`greeting.${greetingKey(localHour(tz))}` as never)}{name ? `, ${name}` : ''}</p>
        </div>
        <button onClick={() => setTab('profile')} aria-label={t('nav.profile')} className="rounded-full"><Avatar name={name} size={44} /></button>
      </header>

      <div className="grid grid-flow-dense grid-cols-2 gap-3 lg:grid-cols-12 lg:gap-4">
        <section className="col-span-2 max-lg:order-first lg:col-span-12 lg:col-start-1 lg:row-start-1 xl:col-span-8">
          <div className="relative min-h-[288px] rounded-[44px] bg-inverse p-6 text-oninverse shadow-lift lg:min-h-[340px] lg:p-9">
            <div className="bg-glow pointer-events-none absolute inset-0 rounded-[44px]" aria-hidden />
            <p className="caption relative !text-oninverse/70 lg:hidden">{formatDate(new Date(), lang, tz, { weekday: 'long', day: 'numeric', month: 'long' })} · {t(`greeting.${greetingKey(localHour(tz))}` as never)}{name ? `, ${name}` : ''}</p>
            <h1 className="display display-headline relative mt-3 !text-[clamp(2.1rem,10.4vw,3.3rem)] lg:mt-0 lg:!text-[clamp(2.6rem,3.2vw,3.7rem)]">{t('hero.line1')}<br />{t('hero.line2')}</h1>
            {data && (
              <p className="relative mt-5 inline-flex max-w-[58%] items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-[13px] font-semibold lg:mt-8">
                <span className="num text-hl">{data.tasks.openTotal}</span>{t('home.openTasks').toLowerCase()}
              </p>
            )}
            <LifeSphere aria-hidden className="float pointer-events-none absolute -bottom-9 -right-8 h-[218px] w-[218px] lg:-right-10 lg:-top-6 lg:bottom-auto lg:h-[310px] lg:w-[310px]" />
          </div>
        </section>
        {isLoading && <><Skeleton className="col-span-2 h-52 rounded-[28px] lg:col-span-4" /><Skeleton className="col-span-1 h-48 rounded-[28px]" /><Skeleton className="col-span-1 h-48 rounded-[28px]" /></>}
        {isError && <div className="col-span-2 lg:col-span-12"><ErrorState onRetry={() => refetch()} /></div>}
        {data && me.settings.widgets.order.filter((k) => !hidden.has(k)).map((k) => widgets[k]())}
      </div>
    </div>
  );
}
