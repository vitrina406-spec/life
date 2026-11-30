import { useEffect, useState } from 'react';
import { CheckSquare, Copy, NotebookPen, Star, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import clsx from 'clsx';
import type { MeDto, TransactionDto } from '@life/types';
import { formatDate } from '@life/i18n';
import { Money } from '../components/widgets';
import { Button, Chip, Field, Select, Sheet, TextArea, TextInput } from '../components/ui';
import { useUI } from '../store/ui';
import { useT, type TKey } from '../lib/i18n';
import { useAccounts, useCategories, useCreateAccount, useCreateNote, useCreateTask, useCreateTransaction, useDeleteNote, useDeleteTask, useUpdateNote, useUpdateTask, queryClient } from '../lib/queries';
import { del as apiDel } from '../lib/api';
import { COMMON_CURRENCIES, isoToLocalInput, localInputToIso } from '../lib/format';
import { clearSession, del } from '../lib/api';
import { haptic } from '../lib/telegram';

type Kind = 'task' | 'expense' | 'income' | 'note';

function useDone() {
  const { closeSheet, toast } = useUI(); const { t } = useT();
  return { ok: (msg = t('common.saved')) => { haptic('success'); toast(msg); closeSheet(); }, fail: (e: unknown) => { haptic('error'); const code = (e as { code?: string })?.code; toast(code && t(`errors.${code}` as TKey) !== `errors.${code}` ? t(`errors.${code}` as TKey) : t('errors.generic'), 'error'); } };
}

function TaskForm({ tz, task }: { tz: string; task?: import('@life/types').TaskDto }) {
  const { t, list } = useT(); const { ok, fail } = useDone();
  const create = useCreateTask(); const update = useUpdateTask(); const remove = useDeleteTask();
  const [title, setTitle] = useState(task?.title ?? ''); const [notes, setNotes] = useState(task?.notes ?? '');
  const [prio, setPrio] = useState(task?.priority ?? 0); const [due, setDue] = useState(isoToLocalInput(task?.dueAt ?? null, tz));
  const submit = () => {
    const dueAt = localInputToIso(due, tz);
    if (task) update.mutate({ id: task.id, body: { title, notes: notes || null, priority: prio, dueAt } }, { onSuccess: () => ok(), onError: fail });
    else create.mutate({ title, notes: notes || undefined, priority: prio, dueAt }, { onSuccess: () => ok(), onError: fail });
  };
  return (
    <div className="space-y-4">
      <Field label={t('tasks.titleField')}><TextInput autoFocus={!task} maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label={t('tasks.priority')}><div className="flex flex-wrap gap-2">{list('tasks.priorities').map((l, i) => <Chip key={i} active={prio === i} onClick={() => setPrio(i)}>{l}</Chip>)}</div></Field>
      <Field label={t('tasks.due')}><TextInput type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
      <Field label={t('tasks.notes')}><TextArea value={notes} onChange={(e) => setNotes(e.target.value)} className="!min-h-20" /></Field>
      <Button disabled={!title.trim() || create.isPending || update.isPending} onClick={submit}>{t('common.save')}</Button>
      {task && <Button variant="danger" onClick={() => remove.mutate(task.id, { onSuccess: () => ok(t('common.deleted')), onError: fail })}><Trash2 size={18} />{t('common.delete')}</Button>}
    </div>
  );
}

function NoteForm({ note }: { note?: import('@life/types').NoteDto }) {
  const { t } = useT(); const { ok, fail } = useDone();
  const create = useCreateNote(); const update = useUpdateNote(); const remove = useDeleteNote();
  const [title, setTitle] = useState(note?.title ?? ''); const [body, setBody] = useState(note?.body ?? ''); const [fav, setFav] = useState(note?.favorite ?? false);
  const submit = () => note
    ? update.mutate({ id: note.id, body: { title, body, favorite: fav } }, { onSuccess: () => ok(), onError: fail })
    : create.mutate({ title, body }, { onSuccess: () => ok(), onError: fail });
  return (
    <div className="space-y-4">
      <Field label={t('notes.titleField')}><TextInput maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label={t('notes.bodyField')}><TextArea autoFocus={!note} value={body} onChange={(e) => setBody(e.target.value)} className="!min-h-40" /></Field>
      {note && <Chip active={fav} onClick={() => setFav(!fav)}><Star size={14} className="mr-1 inline" />{t('notes.favorite')}</Chip>}
      <Button disabled={!(title.trim() || body.trim()) || create.isPending || update.isPending} onClick={submit}>{t('common.save')}</Button>
      {note && <Button variant="danger" onClick={() => remove.mutate(note.id, { onSuccess: () => ok(t('common.deleted')), onError: fail })}><Trash2 size={18} />{t('common.delete')}</Button>}
    </div>
  );
}

function AccountForm({ currency }: { currency: string }) {
  const { t, dict } = useT(); const { ok, fail } = useDone();
  const create = useCreateAccount();
  const [name, setName] = useState(''); const [type, setType] = useState('card'); const [cur, setCur] = useState(currency); const [bal, setBal] = useState('0');
  return (
    <div className="space-y-4">
      <Field label={t('finance.accountName')}><TextInput autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={t('finance.accountType')}><Select value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(dict.finance.accountTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('profile.currency')}><Select value={cur} onChange={(e) => setCur(e.target.value)}>{(COMMON_CURRENCIES.includes(cur) ? COMMON_CURRENCIES : [cur, ...COMMON_CURRENCIES]).map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label={t('finance.openingBalance')}><TextInput inputMode="decimal" value={bal} onChange={(e) => setBal(e.target.value)} /></Field>
      </div>
      <Button disabled={!name.trim() || create.isPending} onClick={() => create.mutate({ name, type, currency: cur, openingBalance: bal }, { onSuccess: () => ok(), onError: fail })}>{t('common.save')}</Button>
    </div>
  );
}

function TxForm({ kind }: { kind: 'income' | 'expense' }) {
  const { t } = useT(); const { ok, fail } = useDone(); const openSheet = useUI((s) => s.openSheet);
  const accounts = useAccounts(); const cats = useCategories(); const create = useCreateTransaction();
  const [amount, setAmount] = useState(''); const [accountId, setAccountId] = useState(''); const [categoryId, setCategoryId] = useState(''); const [merchant, setMerchant] = useState(''); const [note, setNote] = useState('');
  useEffect(() => { if (!accountId && accounts.data?.[0]) setAccountId(accounts.data[0].id); }, [accounts.data, accountId]);
  if (accounts.data && accounts.data.length === 0) return (
    <div className="space-y-4 py-4 text-center"><p className="text-[15px]">{t('finance.needAccount')}</p><Button onClick={() => openSheet({ kind: 'account' })}>{t('home.addAccount')}</Button></div>
  );
  const list = (cats.data ?? []).filter((c) => c.kind === kind);
  return (
    <div className="space-y-4">
      <Field label={t('finance.amount')}><TextInput autoFocus inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} className="!text-2xl !font-bold" /></Field>
      <Field label={t('finance.account')}><Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select></Field>
      <Field label={t('finance.category')}><Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">{t('finance.noCategory')}</option>{list.map((c) => <option key={c.id} value={c.id}>{c.icon ? `${c.icon} ` : ''}{c.name}</option>)}</Select></Field>
      <Field label={t('finance.merchant')}><TextInput maxLength={120} value={merchant} onChange={(e) => setMerchant(e.target.value)} /></Field>
      <Field label={t('finance.note')}><TextInput maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <Button disabled={!amount.trim() || !accountId || create.isPending}
        onClick={() => create.mutate({ accountId, kind, amount, categoryId: categoryId || null, merchant: merchant || undefined, note: note || undefined }, { onSuccess: () => ok(), onError: fail })}>{t('common.save')}</Button>
    </div>
  );
}

function Quick({ me, initial }: { me: MeDto; initial?: Kind }) {
  const { t } = useT(); const [kind, setKind] = useState<Kind | null>(initial ?? null);
  const mods = me.settings.modules;
  const opts = [
    ...(mods.includes('tasks') ? [{ k: 'task' as Kind, icon: <CheckSquare size={22} />, label: t('tasks.add') }] : []),
    ...(mods.includes('finance') ? [{ k: 'expense' as Kind, icon: <TrendingDown size={22} />, label: t('finance.addExpense') }, { k: 'income' as Kind, icon: <TrendingUp size={22} />, label: t('finance.addIncome') }] : []),
    ...(mods.includes('notes') ? [{ k: 'note' as Kind, icon: <NotebookPen size={22} />, label: t('notes.add') }] : []),
  ];
  const shapes = ['rounded-[36px_20px_36px_20px] bg-hl text-onhl', 'rounded-[20px_36px_20px_36px] bg-card2', 'rounded-[36px_20px_36px_20px] bg-card2', 'rounded-[20px_36px_20px_36px] bg-inverse text-oninverse'];
  if (!kind) return <div className="grid grid-cols-2 gap-3 pb-2">{opts.map((o, i) => (
    <button key={o.k} onClick={() => { haptic('select'); setKind(o.k); }} className={clsx('flex min-h-[116px] flex-col items-start justify-between p-5 text-left transition active:scale-[.97]', shapes[i % 4], i === 0 && opts.length % 2 === 1 && 'col-span-2')}><span className="opacity-90">{o.icon}</span><span className="display text-[22px]">{o.label}</span></button>
  ))}</div>;
  return kind === 'task' ? <TaskForm tz={me.settings.timezone} /> : kind === 'note' ? <NoteForm /> : <TxForm kind={kind} />;
}

function TxView({ tx }: { tx: TransactionDto }) {
  const { t, lang } = useT(); const { ok, fail } = useDone(); const qc = queryClient; const tz = 'UTC';
  const cats = useCategories(); const accounts = useAccounts();
  const cat = cats.data?.find((c) => c.id === tx.categoryId)?.name ?? t('finance.noCategory');
  const acc = accounts.data?.find((a) => a.id === tx.accountId)?.name ?? '';
  return (
    <div className="space-y-5">
      <div><p className="caption">{tx.kind === 'income' ? t('finance.income') : t('finance.expense')}</p><Money minor={tx.amountMinor} currency={tx.currency} animateIt={false} className="mt-1" /></div>
      <dl className="divide-y divide-line text-[15px]">
        {[[t('finance.category'), cat], [t('finance.account'), acc], [t('finance.date'), formatDate(tx.occurredAt, lang, tz, { day: 'numeric', month: 'long', year: 'numeric' })], tx.merchant ? [t('finance.merchant'), tx.merchant] : null, tx.note ? [t('finance.note'), tx.note] : null].filter((x): x is string[] => !!x).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-muted">{k}</dt><dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">{v}</dd></div>
        ))}
      </dl>
      <p className="text-xs text-muted">{t('finance.deleteHint')}</p>
      <Button variant="danger" onClick={() => apiDel(`/finance/transactions/${tx.id}`).then(() => qc.invalidateQueries()).then(() => ok(t('common.deleted')), fail)}><Trash2 size={18} />{t('common.delete')}</Button>
    </div>
  );
}

function ExportView({ json }: { json: string }) {
  const { t } = useT(); const toast = useUI((s) => s.toast);
  const copy = async () => {
    try { await navigator.clipboard.writeText(json); toast(t('common.copied')); }
    catch { const ta = document.getElementById('export-ta') as HTMLTextAreaElement | null; ta?.select(); document.execCommand?.('copy'); toast(t('common.copied')); }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t('profile.exportHint')}</p>
      <textarea id="export-ta" readOnly value={json} className="h-56 w-full rounded-2xl border border-line bg-card2 p-3 font-mono text-xs" />
      <Button onClick={copy}><Copy size={18} />{t('common.copy')}</Button>
    </div>
  );
}

function DeleteView() {
  const { t } = useT(); const { fail } = useDone(); const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-4">
      <p className="text-[15px]">{t('profile.deleteConfirm')}</p>
      <Button variant="danger" disabled={busy} onClick={async () => {
        setBusy(true);
        try { await del('/me'); clearSession(); queryClient.clear(); location.reload(); } catch (e) { setBusy(false); fail(e); }
      }}><Trash2 size={18} />{t('profile.deleteAccount')}</Button>
    </div>
  );
}

export function Sheets({ me }: { me: MeDto }) {
  const { sheet, closeSheet } = useUI(); const { t } = useT();
  const title = !sheet ? '' : sheet.kind === 'quick' ? t('nav.add') : sheet.kind === 'task' ? t('tasks.title') : sheet.kind === 'note' ? t('notes.title') : sheet.kind === 'tx' ? t('finance.transaction') : sheet.kind === 'account' ? t('finance.newAccount') : sheet.kind === 'export' ? t('profile.exportData') : t('profile.deleteAccount');
  return (
    <Sheet open={!!sheet} onClose={closeSheet} title={title}>
      {sheet?.kind === 'quick' && <Quick key={sheet.initial ?? 'x'} me={me} initial={sheet.initial} />}
      {sheet?.kind === 'task' && <TaskForm tz={me.settings.timezone} task={sheet.task} />}
      {sheet?.kind === 'note' && <NoteForm note={sheet.note} />}
      {sheet?.kind === 'tx' && <TxView tx={sheet.tx} />}
      {sheet?.kind === 'account' && <AccountForm currency={me.settings.currency} />}
      {sheet?.kind === 'export' && <ExportView json={sheet.json} />}
      {sheet?.kind === 'delete' && <DeleteView />}
    </Sheet>
  );
}
