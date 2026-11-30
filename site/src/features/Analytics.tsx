import { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MeDto } from '@life/types';
import { formatDate } from '@life/i18n';
import { CalendarDots } from '../art/objects';
import { Card, EmptyState, ErrorState, Segmented, SectionHeading, Skeleton } from '../components/ui';
import { Money, useCountUp } from '../components/widgets';
import { useFinanceAnalytics, useTaskStats } from '../lib/queries';
import { useT } from '../lib/i18n';
import { money } from '../lib/format';

const C = { income: 'var(--c1)', expense: 'var(--c2)' };
type P = 'week' | 'month' | 'year';

function Legend({ items }: { items: { color: string; label: string }[] }) {
  return <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold">{items.map((i) => <span key={i.label} className="flex items-center gap-2"><i className="h-[3px] w-4 rounded-full" style={{ background: i.color }} />{i.label}</span>)}</div>;
}

export function Analytics({ me }: { me: MeDto }) {
  const { t, lang, locale } = useT();
  const [period, setPeriod] = useState<P>('month');
  const fin = useFinanceAnalytics(period);
  const tasks = useTaskStats(period);
  const cur = fin.data?.currency ?? me.settings.currency;
  const fmtDay = (d: string) => formatDate(d + 'T12:00:00Z', lang, 'UTC', { day: 'numeric', month: 'short' });
  const tick = { fill: 'var(--muted)', fontSize: 11, fontFamily: 'var(--font-ui)' };
  const tip = { background: 'var(--inverse)', border: 'none', borderRadius: 16, color: 'var(--on-inverse)', fontSize: 13, boxShadow: 'var(--shadow-lift)' };
  const empty = fin.data && fin.data.incomeMinor === 0 && fin.data.expenseMinor === 0;
  const done = useCountUp(tasks.data?.completed ?? 0, 0.8);
  const net = (fin.data?.incomeMinor ?? 0) - (fin.data?.expenseMinor ?? 0);

  return (
    <div className="space-y-5 pt-4 lg:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display display-headline">{t('analytics.title')}</h1>
        <div className="w-full lg:w-[360px]"><Segmented value={period} onChange={setPeriod} label="period" options={(['week', 'month', 'year'] as P[]).map((p) => ({ value: p, label: t(`analytics.period.${p}` as never) }))} /></div>
      </header>
      {(fin.isLoading || tasks.isLoading) && <div className="grid grid-cols-1 gap-4 lg:grid-cols-12"><Skeleton className="h-44 lg:col-span-7" /><Skeleton className="h-44 lg:col-span-5" /></div>}
      {(fin.isError || tasks.isError) && <ErrorState onRetry={() => { fin.refetch(); tasks.refetch(); }} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {fin.data && (
          <Card tone="inverse" className="overflow-hidden rounded-[44px] p-6 lg:col-span-7 lg:p-8">
            <div className="bg-glow pointer-events-none absolute inset-0" aria-hidden />
            <p className="caption relative !text-oninverse/70">{t('analytics.income')} − {t('analytics.expense')}</p>
            <div className="relative mt-2"><Money minor={net} currency={cur} /></div>
            <div className="relative mt-6 grid max-w-sm grid-cols-2 gap-5">
              <div><p className="caption !text-oninverse/60">{t('analytics.income')}</p><Money minor={fin.data.incomeMinor} currency={cur} size="lead" className="!text-hl" /></div>
              <div><p className="caption !text-oninverse/60">{t('analytics.expense')}</p><Money minor={fin.data.expenseMinor} currency={cur} size="lead" /></div>
            </div>
          </Card>
        )}
        {tasks.data && (
          <Card tone="lime" className="overflow-hidden rounded-[28px_44px_28px_44px] p-6 lg:col-span-5">
            <p className="caption !text-onhl/70">{t('analytics.tasksDone')}</p>
            <p className="num mt-2 text-[96px] font-extralight leading-[.85] tracking-[-0.05em]">{Math.round(done)}</p>
            {tasks.data.completed === 0 ? <p className="mt-2 max-w-[22ch] text-sm font-semibold opacity-70">{t('analytics.noData')}</p> : tasks.data.byDay.length < 3 ? null : (
              <div className="mt-3 h-24 text-onhl" role="img" aria-label={t('analytics.tasksDone')}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tasks.data.byDay} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                    <Tooltip cursor={false} contentStyle={tip} labelFormatter={(l) => fmtDay(String(l))} formatter={(v) => [v, t('analytics.tasksDone')]} />
                    <Bar dataKey="completed" fill="currentColor" radius={[3, 3, 0, 0]} maxBarSize={10} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        )}
      </div>

      {fin.data && (empty ? <Card tone="flat"><EmptyState art={<CalendarDots className="text-muted" />} title={t('analytics.noData')} /></Card> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="space-y-4 p-6 lg:col-span-7">
            <SectionHeading title={t('analytics.incomeVsExpense')} />
            <Legend items={[{ color: C.income, label: t('analytics.income') }, { color: C.expense, label: t('analytics.expense') }]} />
            <div className="h-56" role="img" aria-label={t('analytics.incomeVsExpense')}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={fin.data.byDay.map((d) => ({ date: d.date, i: d.incomeMinor / 100, e: d.expenseMinor / 100 }))} margin={{ left: 0, right: 6, top: 6 }}>
                  <defs>
                    <linearGradient id="gi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--c1)" stopOpacity=".28" /><stop offset="1" stopColor="var(--c1)" stopOpacity="0" /></linearGradient>
                    <linearGradient id="ge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--c2)" stopOpacity=".28" /><stop offset="1" stopColor="var(--c2)" stopOpacity="0" /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="date" tickFormatter={fmtDay} tick={tick} axisLine={false} tickLine={false} minTickGap={28} />
                  <YAxis tick={tick} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => new Intl.NumberFormat(locale, { notation: 'compact' }).format(v)} />
                  <Tooltip cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} contentStyle={tip} labelFormatter={(l) => fmtDay(String(l))} formatter={(v, n) => [money(Math.round(Number(v) * 100), cur, lang), n === 'i' ? t('analytics.income') : t('analytics.expense')]} />
                  <Area animationDuration={700} type="monotone" dataKey="i" stroke={C.income} strokeWidth={1.75} fill="url(#gi)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }} />
                  <Area animationDuration={700} type="monotone" dataKey="e" stroke={C.expense} strokeWidth={1.75} fill="url(#ge)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="space-y-4 p-6 lg:col-span-5">
            <SectionHeading title={t('analytics.spendingByCategory')} />
            {fin.data.byCategory.length === 0 ? <p className="text-sm text-muted">{t('analytics.noData')}</p> : (
              <ul className="space-y-4">{fin.data.byCategory.slice(0, 7).map((c, i) => (
                <li key={c.categoryId ?? 'none'}>
                  <div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="min-w-0 truncate font-semibold">{c.name || t('finance.noCategory')}</span><b className="num shrink-0 font-medium">{money(c.expenseMinor, cur, lang)}</b></div>
                  <div className="h-[3px] rounded-full bg-ink/10"><div className="h-full rounded-full" style={{ width: `${Math.max(3, (c.expenseMinor / (fin.data!.byCategory[0]?.expenseMinor || 1)) * 100)}%`, background: C.income, opacity: 1 - i * 0.1 }} /></div>
                </li>
              ))}</ul>
            )}
          </Card>
        </div>
      ))}
    </div>
  );
}
