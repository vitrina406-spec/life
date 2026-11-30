import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import type { AccountDto, MeDto, TransactionDto } from '@life/types';
import { formatDate } from '@life/i18n';
import { CoinStack } from '../art/objects';
import { Button, Card, Chip, EmptyState, ErrorState, IconButton, SectionHeading, Skeleton } from '../components/ui';
import { Money } from '../components/widgets';
import { useAccounts, useCategories, useFinanceAnalytics, useTransactions } from '../lib/queries';
import { useT } from '../lib/i18n';
import { tg } from '../lib/telegram';
import { useUI } from '../store/ui';

const SHAPES = ['rounded-[44px_24px_44px_24px]', 'rounded-[24px_44px_24px_44px]', 'rounded-[36px]'];

function AccountCard({ a, i }: { a: AccountDto; i: number }) {
  const { dict } = useT();
  const tone = a.type === 'cash' ? 'bg-hl text-onhl' : a.type === 'savings' ? 'bg-inverse text-oninverse' : 'bg-card text-ink shadow-soft';
  return (
    <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 300, damping: 30 }}
      className={clsx('flex h-[148px] w-[216px] shrink-0 flex-col justify-between p-5 lg:w-auto', SHAPES[i % SHAPES.length], tone)}>
      <div className="min-w-0"><p className="truncate text-[15px] font-bold">{a.name}</p><p className="caption !text-current opacity-60">{(dict.finance.accountTypes as Record<string, string>)[a.type] ?? a.type} · {a.currency}</p></div>
      <Money minor={a.balanceMinor} currency={a.currency} size="lead" />
    </motion.div>
  );
}

function TxRow({ tx, name, onOpen }: { tx: TransactionDto; name: string; onOpen: () => void }) {
  const { lang } = useT();
  const income = tx.kind === 'income';
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 py-3 text-left">
      <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', income ? 'bg-hl text-onhl' : 'bg-card2 text-ink')}>{income ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{tx.merchant || name}</span><span className="block truncate text-xs text-muted">{tx.merchant ? name : (tx.note ?? '')}</span></span>
      <span className={clsx('num shrink-0 text-[15px] font-bold', income && 'text-income')}>{income ? '+' : '−'}<Money minor={tx.amountMinor} currency={tx.currency} size="body" animateIt={false} className="!font-bold" /></span>
      <span className="sr-only">{formatDate(tx.occurredAt, lang, 'UTC')}</span>
    </button>
  );
}

export function Finance({ me }: { me: MeDto }) {
  const { t, lang } = useT();
  const { setTab, openSheet } = useUI();
  const accounts = useAccounts(); const txs = useTransactions(); const cats = useCategories(); const month = useFinanceAnalytics('month');
  const [catId, setCatId] = useState<string | null>(null);
  const tz = me.settings.timezone;

  useEffect(() => { // Telegram «Назад» возвращает на главную
    const back = () => setTab('home');
    tg?.BackButton.show(); tg?.BackButton.onClick(back);
    return () => { tg?.BackButton.offClick(back); tg?.BackButton.hide(); };
  }, [setTab]);

  const totals = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of accounts.data ?? []) m.set(a.currency, (m.get(a.currency) ?? 0) + a.balanceMinor);
    return [...m.entries()];
  }, [accounts.data]);
  const catName = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c.name])), [cats.data]);
  const nameOf = (tx: TransactionDto) => (tx.categoryId ? catName.get(tx.categoryId) : null) ?? t('finance.noCategory');
  const shown = (txs.data ?? []).filter((x) => catId === null || x.categoryId === (catId === '_' ? null : catId));
  const groups = useMemo(() => {
    const g = new Map<string, TransactionDto[]>();
    for (const x of shown) { const k = formatDate(x.occurredAt, lang, tz, { weekday: 'long', day: 'numeric', month: 'long' }); g.set(k, [...(g.get(k) ?? []), x]); }
    return [...g.entries()];
  }, [shown, lang, tz]);
  const cur = month.data?.currency ?? me.settings.currency;
  const spend = month.data?.byCategory ?? [];
  const spendTotal = spend.reduce((s, c) => s + c.expenseMinor, 0) || 1;
  const loading = accounts.isLoading || txs.isLoading;

  return (
    <div className="space-y-6 pt-4 lg:pt-10">
      <header className="flex items-center gap-3">
        <IconButton label={t('common.back')} onClick={() => setTab('home')} className="lg:hidden"><ArrowLeft size={20} /></IconButton>
        <h1 className="display display-headline">{t('finance.title')}</h1>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="relative overflow-hidden rounded-[44px] bg-inverse p-6 text-oninverse shadow-lift lg:col-span-7 lg:p-9">
          <div className="bg-glow pointer-events-none absolute inset-0" aria-hidden />
          <p className="caption relative !text-oninverse/70">{t('finance.totalBalance')}</p>
          <div className="relative mt-3 space-y-2 pr-24 lg:pr-48">
            {accounts.isLoading ? <Skeleton className="h-16 w-56" /> : totals.length === 0 ? <p className="figure opacity-40">0</p> : totals.map(([c, v]) => <div key={c}><Money minor={v} currency={c} /></div>)}
          </div>
          <div className="relative mt-7 grid max-w-sm grid-cols-2 gap-5">
            <div><p className="caption !text-oninverse/60">{t('home.monthIncome')}</p>{month.data ? <Money minor={month.data.incomeMinor} currency={cur} size="lead" className="!text-hl" /> : <Skeleton className="h-6 w-24" />}</div>
            <div><p className="caption !text-oninverse/60">{t('home.monthExpenses')}</p>{month.data ? <Money minor={month.data.expenseMinor} currency={cur} size="lead" /> : <Skeleton className="h-6 w-24" />}</div>
          </div>
          <div className="relative mt-7 flex gap-2.5">
            <Button variant="lime" className="!w-auto flex-1 lg:!flex-none" onClick={() => openSheet({ kind: 'quick', initial: 'expense' })}><TrendingDown size={18} />{t('finance.addExpense')}</Button>
            <Button variant="inverse" className="!w-auto flex-1 lg:!flex-none" onClick={() => openSheet({ kind: 'quick', initial: 'income' })}><TrendingUp size={18} />{t('finance.addIncome')}</Button>
          </div>
          <CoinStack aria-hidden className="float pointer-events-none absolute -right-7 -top-5 h-[136px] w-[136px] lg:-right-4 lg:top-2 lg:h-[250px] lg:w-[250px]" />
        </section>

        <section className="space-y-3 lg:col-span-5">
          <SectionHeading title={t('finance.accounts')} />
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0">
            {accounts.data?.map((a, i) => <AccountCard key={a.id} a={a} i={i} />)}
            <button onClick={() => openSheet({ kind: 'account' })} className="flex h-[148px] w-[120px] shrink-0 flex-col items-center lg:w-full justify-center gap-2 rounded-[36px] border border-dashed border-ink/25 text-muted transition active:scale-95">
              <Plus size={22} /><span className="px-2 text-center text-xs font-semibold">{t('finance.newAccount')}</span>
            </button>
          </div>
        </section>
      </div>

      {spend.length > 0 && (
        <section className="space-y-3">
          <SectionHeading title={t('analytics.spendingByCategory')} aside={t('finance.thisMonth')} />
          <div className="flex h-2 gap-[3px] overflow-hidden rounded-full" role="img" aria-label={t('analytics.spendingByCategory')}>
            {spend.map((c, i) => <button key={c.categoryId ?? '_'} aria-label={c.name} onClick={() => setCatId(catId === (c.categoryId ?? '_') ? null : (c.categoryId ?? '_'))} className="h-full rounded-full transition-opacity" style={{ width: `${(c.expenseMinor / spendTotal) * 100}%`, background: 'var(--c1)', opacity: catId === null || catId === (c.categoryId ?? '_') ? 1 - Math.min(i, 6) * 0.11 : 0.15 }} />)}
          </div>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <Chip active={catId === null} onClick={() => setCatId(null)}>{t('finance.allCategories')}</Chip>
            {spend.map((c) => { const id = c.categoryId ?? '_'; return <Chip key={id} active={catId === id} onClick={() => setCatId(catId === id ? null : id)}>{c.name || t('finance.noCategory')} · <span className="num">{Math.round((c.expenseMinor / spendTotal) * 100)}%</span></Chip>; })}
          </div>
        </section>
      )}

      <section className="space-y-1">
        <SectionHeading title={t('finance.history')} />
        {loading && <><Skeleton className="mt-3 h-14" /><Skeleton className="mt-2 h-14" /></>}
        {txs.isError && <ErrorState onRetry={() => txs.refetch()} />}
        {txs.data && shown.length === 0 && <Card tone="flat" className="mt-3"><EmptyState art={<CoinStack />} title={t('finance.noTransactions')} hint={t('finance.noTransactionsHint')} /></Card>}
        {groups.map(([day, rows]) => (
          <div key={day} className="pt-3">
            <p className="caption mb-1 px-1 first-letter:uppercase">{day}</p>
            <div className="divide-y divide-line">{rows.map((x) => <TxRow key={x.id} tx={x} name={nameOf(x)} onOpen={() => openSheet({ kind: 'tx', tx: x })} />)}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
