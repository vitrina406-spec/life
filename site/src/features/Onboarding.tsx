import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LANGUAGES, MODULES, USE_GOALS, type MeDto, type Language, type SettingsUpdate } from '@life/types';
import { LANG_NAMES } from '@life/i18n';
import { LifeSphere } from '../art/objects';
import { Button, Chip, Field, Select, Toggle } from '../components/ui';
import { useLang, useT, type TKey } from '../lib/i18n';
import { useUpdateSettings } from '../lib/queries';
import { COMMON_CURRENCIES, allTimezones, deviceTimezone } from '../lib/format';
import { useUI } from '../store/ui';

const STEPS = 5;
export function Onboarding({ me }: { me: MeDto }) {
  const { t } = useT();
  const setLang = useLang((s) => s.setLang);
  const save = useUpdateSettings();
  const toast = useUI((s) => s.toast);
  const [step, setStep] = useState(0);
  const [lang, setL] = useState<Language>(me.settings.language);
  const [currency, setCurrency] = useState(me.settings.currency);
  const [timezone, setTz] = useState(deviceTimezone());
  const [goals, setGoals] = useState<string[]>([]);
  const [modules, setModules] = useState<string[]>(['tasks', 'finance', 'notes']);
  const [daily, setDaily] = useState(true);
  const [reminders, setReminders] = useState(true);
  const zones = useMemo(() => { const z = allTimezones(); return z.includes(timezone) ? z : [timezone, ...z]; }, [timezone]);
  const toggle = (arr: string[], set: (v: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const live = modules.filter((m) => ['tasks', 'finance', 'notes'].includes(m));

  const finish = () => save.mutate({
    language: lang, currency, timezone, goals: goals as SettingsUpdate['goals'], modules: (modules.length ? modules : ['tasks']) as SettingsUpdate['modules'],
    notifications: { ...me.settings.notifications, dailySummary: daily, reminders }, completeOnboarding: true,
  }, { onError: () => toast(t('errors.generic'), 'error') });

  const pages = [
    <div key="0" className="flex min-h-[60dvh] flex-col justify-end pb-4 lg:justify-center">
      <h1 className="display display-hero relative z-10 max-w-[7ch] !text-[clamp(3.6rem,17vw,7.5rem)]">LIFE</h1>
      <p className="relative z-10 mt-4 max-w-[26ch] text-[17px] leading-snug opacity-80">{t('onboarding.welcomeText')}</p>
    </div>,
    <div key="1" className="space-y-5 pt-24">
      <h2 className="display display-headline !text-[clamp(2.2rem,9vw,3.4rem)]">{t('onboarding.languageTitle')}</h2>
      <div className="grid grid-cols-2 gap-2">{LANGUAGES.map((l) => <Chip key={l} active={lang === l} onClick={() => { setL(l); setLang(l); }}>{LANG_NAMES[l]}</Chip>)}</div>
      <Field label={t('onboarding.currencyTitle')}><Select value={currency} onChange={(e) => setCurrency(e.target.value)}>{COMMON_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
      <Field label={`${t('onboarding.timezoneTitle')} · ${t('onboarding.timezoneDetected')}`}><Select value={timezone} onChange={(e) => setTz(e.target.value)}>{zones.map((z) => <option key={z}>{z}</option>)}</Select></Field>
    </div>,
    <div key="2" className="space-y-5 pt-24">
      <h2 className="display display-headline !text-[clamp(2.2rem,9vw,3.4rem)]">{t('onboarding.goalsTitle')}</h2>
      <div className="flex flex-wrap gap-2">{USE_GOALS.map((g) => <Chip key={g} active={goals.includes(g)} onClick={() => toggle(goals, setGoals, g)}>{t(`onboarding.goals.${g}` as TKey)}</Chip>)}</div>
    </div>,
    <div key="3" className="space-y-5 pt-24">
      <h2 className="display display-headline !text-[clamp(2.2rem,9vw,3.4rem)]">{t('onboarding.modulesTitle')}</h2>
      <p className="text-sm text-muted">{t('onboarding.modulesHint')}</p>
      <div className="space-y-2">
        {MODULES.filter((m) => ['tasks', 'finance', 'notes'].includes(m)).map((m) => (
          <div key={m} className="flex items-center justify-between rounded-full bg-oninverse/10 py-2 pl-6 pr-2">
            <span className="font-medium">{t(`modules.${m}` as TKey)}</span>
            <Toggle label={t(`modules.${m}` as TKey)} checked={modules.includes(m)} onChange={() => toggle(modules, setModules, m)} />
          </div>
        ))}
      </div>
    </div>,
    <div key="4" className="space-y-5 pt-24">
      <h2 className="display display-headline !text-[clamp(2.2rem,9vw,3.4rem)]">{t('onboarding.notificationsTitle')}</h2>
      {[[t('onboarding.dailySummary'), daily, setDaily], [t('onboarding.reminders'), reminders, setReminders]].map(([label, v, set]) => (
        <div key={label as string} className="flex items-center justify-between rounded-full bg-oninverse/10 py-2 pl-6 pr-2">
          <span className="font-medium">{label as string}</span><Toggle label={label as string} checked={v as boolean} onChange={set as (v: boolean) => void} />
        </div>
      ))}
    </div>,
  ];
  const last = step === STEPS - 1;
  return (
    <div className="on-dark relative h-full overflow-hidden bg-inverse text-oninverse">
      <div className="bg-glow pointer-events-none absolute inset-0" aria-hidden />
      <LifeSphere aria-hidden className={`float pointer-events-none absolute transition-all duration-700 ease-out ${step === 0 ? '-right-16 top-8 h-[360px] w-[360px] lg:right-[8%] lg:top-[12%] lg:h-[560px] lg:w-[560px]' : '-right-10 -top-6 h-[170px] w-[170px] opacity-90 lg:right-[6%] lg:top-10 lg:h-[300px] lg:w-[300px]'}`} />
      <div className="relative mx-auto flex h-full max-w-[560px] flex-col px-6 safe-top safe-bottom lg:max-w-[1000px] lg:px-12">
        <div className="flex gap-1.5 pt-5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS} aria-valuenow={step + 1}>
          {Array.from({ length: STEPS }, (_, i) => <div key={i} className={`h-[3px] flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-hl' : 'bg-oninverse/20'}`} />)}
        </div>
        <div className="flex-1 overflow-y-auto py-6 no-scrollbar lg:max-w-[460px]">
          <AnimatePresence mode="wait"><motion.div key={step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>{pages[step]}</motion.div></AnimatePresence>
        </div>
        <div className="flex gap-2 pb-5 lg:max-w-[460px]">
          {step > 0 && <Button variant="inverse" className="!w-28 !bg-oninverse/15 !text-oninverse" onClick={() => setStep(step - 1)}>{t('common.back')}</Button>}
          <Button variant="lime" disabled={save.isPending} onClick={() => (last ? finish() : setStep(step + 1))}>{last ? t('onboarding.start') : t('common.next')}</Button>
        </div>
      </div>
    </div>
  );
}
