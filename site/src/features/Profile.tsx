import { ArrowDown, ArrowUp, Download, Eye, EyeOff, Trash2 } from 'lucide-react';
import { LANGUAGES, type MeDto, type WidgetKey } from '@life/types';
import { LANG_NAMES } from '@life/i18n';
import { Avatar } from '../components/Avatar';
import { Button, Card, Field, IconButton, Segmented, SectionHeading, Select } from '../components/ui';
import { useT, useLang } from '../lib/i18n';
import { useUpdateSettings } from '../lib/queries';
import { COMMON_CURRENCIES, allTimezones } from '../lib/format';
import { api } from '../lib/api';
import { useUI } from '../store/ui';
import { haptic } from '../lib/telegram';

const WIDGET_LABEL: Record<WidgetKey, string> = { overview: 'home.overview', tasks: 'home.tasksToday', finance: 'home.balance', notes: 'home.recentNotes' };

export function Profile({ me }: { me: MeDto }) {
  const { t } = useT();
  const setLang = useLang((s) => s.setLang);
  const upd = useUpdateSettings();
  const { openSheet, toast } = useUI();
  const s = me.settings;
  const zones = allTimezones(); const tzs = zones.includes(s.timezone) ? zones : [s.timezone, ...zones];
  const curs = COMMON_CURRENCIES.includes(s.currency) ? COMMON_CURRENCIES : [s.currency, ...COMMON_CURRENCIES];
  const save = (b: Parameters<typeof upd.mutate>[0]) => upd.mutate(b, { onError: () => toast(t('errors.generic'), 'error') });

  const move = (k: WidgetKey, d: -1 | 1) => {
    const o = [...s.widgets.order]; const i = o.indexOf(k); const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j]!, o[i]!]; haptic('select'); save({ widgets: { order: o, hidden: s.widgets.hidden } });
  };
  const toggleHidden = (k: WidgetKey) => {
    const h = s.widgets.hidden.includes(k) ? s.widgets.hidden.filter((x) => x !== k) : [...s.widgets.hidden, k];
    save({ widgets: { order: s.widgets.order, hidden: h } });
  };
  const doExport = async () => {
    try { const data = await api<unknown>('/me/export'); openSheet({ kind: 'export', json: JSON.stringify(data, null, 2) }); }
    catch { toast(t('errors.generic'), 'error'); }
  };

  return (
    <div className="space-y-5 pt-4 lg:pt-10">
      <header className="flex items-center gap-4">
        <Avatar name={me.firstName} size={72} />
        <div className="min-w-0"><h1 className="display display-headline truncate !text-[clamp(2.2rem,8vw,3.4rem)]">{me.firstName ?? 'LIFE'}</h1>{me.username && <p className="caption mt-1">@{me.username}</p>}</div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-4 p-6">
          <SectionHeading title={t('profile.settings')} />
          <Field label={t('profile.language')}><Select value={s.language} onChange={(e) => { setLang(e.target.value as never); save({ language: e.target.value as never }); }}>{LANGUAGES.map((l) => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('profile.currency')}><Select value={s.currency} onChange={(e) => save({ currency: e.target.value })}>{curs.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label={t('profile.timezone')}><Select value={s.timezone} onChange={(e) => save({ timezone: e.target.value })}>{tzs.map((z) => <option key={z}>{z}</option>)}</Select></Field>
          </div>
          <Field label={t('profile.theme')}><Segmented label="theme" value={s.theme} onChange={(v) => save({ theme: v })} options={(['auto', 'light', 'dark'] as const).map((v) => ({ value: v, label: t(`profile.themes.${v}` as never) }))} /></Field>
        </Card>

        <div className="space-y-4">
          <Card className="space-y-2 p-6">
            <SectionHeading title={t('profile.widgets')} className="mb-2" />
            {s.widgets.order.map((k, i) => {
              const hidden = s.widgets.hidden.includes(k);
              return (
                <div key={k} className="flex items-center gap-1 rounded-full bg-card2 py-1 pl-5 pr-1.5">
                  <span className={`flex-1 text-sm font-semibold ${hidden ? 'text-muted line-through' : ''}`}>{t(WIDGET_LABEL[k] as never)}</span>
                  <IconButton label="up" disabled={i === 0} onClick={() => move(k, -1)} className="!h-10 !w-10 !bg-transparent disabled:opacity-30"><ArrowUp size={17} /></IconButton>
                  <IconButton label="down" disabled={i === s.widgets.order.length - 1} onClick={() => move(k, 1)} className="!h-10 !w-10 !bg-transparent disabled:opacity-30"><ArrowDown size={17} /></IconButton>
                  <IconButton label={hidden ? 'show' : 'hide'} onClick={() => toggleHidden(k)} className="!h-10 !w-10 !bg-transparent">{hidden ? <EyeOff size={17} /> : <Eye size={17} />}</IconButton>
                </div>
              );
            })}
          </Card>
          <Card className="space-y-3 p-6">
            <SectionHeading title={t('profile.data')} />
            <p className="text-sm text-muted">{t('profile.privacy')}</p>
            <Button variant="soft" onClick={doExport}><Download size={18} />{t('profile.exportData')}</Button>
            <Button variant="danger" onClick={() => openSheet({ kind: 'delete' })}><Trash2 size={18} />{t('profile.deleteAccount')}</Button>
          </Card>
        </div>
      </div>
      <p className="caption pb-2 text-center">LIFE 0.2 · {import.meta.env.MODE}</p>
    </div>
  );
}
