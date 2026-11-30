import { motion } from 'framer-motion';
import { BarChart3, Home, ListChecks, Plus, User, Wallet } from 'lucide-react';
import clsx from 'clsx';
import type { MeDto } from '@life/types';
import { useUI, type Tab } from '../store/ui';
import { useT } from '../lib/i18n';
import { haptic } from '../lib/telegram';
import { LogoMark } from '../art/objects';
import { Avatar } from './Avatar';

const ICONS = { home: Home, plan: ListChecks, finance: Wallet, analytics: BarChart3, profile: User } as const;
const LABEL = { home: 'nav.home', plan: 'nav.plan', finance: 'nav.finance', analytics: 'nav.analytics', profile: 'nav.profile' } as const;

/** Нижняя панель (mobile): тёмная плита, активный пункт — лаймовая «капсула», центральная кнопка — органическая форма. */
export function TabBar() {
  const { tab, setTab, openSheet } = useUI();
  const { t } = useT();
  const active: Tab = tab === 'finance' ? 'home' : tab;
  const item = (key: 'home' | 'plan' | 'analytics' | 'profile') => {
    const Icon = ICONS[key]; const on = active === key;
    return (
      <button key={key} onClick={() => { haptic('select'); setTab(key); }} aria-current={on ? 'page' : undefined} aria-label={t(LABEL[key])}
        className={clsx('relative flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 transition-[flex-grow] duration-300', on ? 'flex-[1.6]' : 'flex-1')}>
        {on && <motion.span layoutId="tab-pill" className="absolute inset-x-1.5 inset-y-1 rounded-[22px] bg-hl" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
        <Icon size={21} strokeWidth={on ? 2.4 : 1.8} className={clsx('relative', on ? 'text-onhl' : 'opacity-70')} />
        <span className={clsx('relative max-w-full truncate text-[10px] font-bold leading-none tracking-tight', on ? 'text-onhl' : 'hidden opacity-60 min-[440px]:block')}>{t(LABEL[key])}</span>
      </button>
    );
  };
  return (
    <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-3 pb-3 lg:hidden">
      <div className="relative mx-auto flex h-[70px] max-w-[520px] items-center rounded-[36px] bg-inverse px-2 text-oninverse shadow-lift">
        {item('home')}{item('plan')}
        <div className="w-[84px] shrink-0" aria-hidden />
        {item('analytics')}{item('profile')}
        <motion.button aria-label={t('nav.add')} whileTap={{ scale: 0.9, rotate: 90 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}
          onClick={() => { haptic('tap'); openSheet({ kind: 'quick' }); }}
          className="organic absolute left-1/2 top-[-22px] flex h-[68px] w-[68px] -translate-x-1/2 items-center justify-center bg-hl text-onhl shadow-[0_14px_30px_-10px_rgb(221_247_122/.55)] ring-[6px] ring-bg">
          <Plus size={30} strokeWidth={2.6} />
        </motion.button>
      </div>
    </nav>
  );
}

/** Боковая навигация (desktop ≥ 1024 px). */
export function Sidebar({ me }: { me: MeDto }) {
  const { tab, setTab, openSheet } = useUI();
  const { t } = useT();
  const keys = ['home', 'plan', 'finance', 'analytics', 'profile'] as const;
  return (
    <aside className="hidden p-4 lg:block">
      <div className="sticky top-4 flex h-[calc(100dvh-2rem)] w-[264px] flex-col rounded-[36px] bg-inverse p-5 text-oninverse shadow-lift">
        <div className="flex items-center gap-2.5 px-2 pt-1"><LogoMark size={28} /><span className="display text-[28px]">LIFE</span></div>
        <button onClick={() => { haptic('tap'); openSheet({ kind: 'quick' }); }} className="mt-8 flex h-14 items-center justify-between rounded-full bg-hl pl-6 pr-2 text-[15px] font-bold text-onhl transition active:scale-[.98]">
          {t('nav.add')}<span className="organic flex h-10 w-10 items-center justify-center bg-onhl text-hl"><Plus size={20} strokeWidth={2.6} /></span>
        </button>
        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          {keys.map((k) => { const Icon = ICONS[k]; const on = tab === k;
            return (
              <button key={k} onClick={() => { haptic('select'); setTab(k); }} aria-current={on ? 'page' : undefined}
                className={clsx('relative flex h-12 items-center gap-3 rounded-full px-4 text-[15px] font-semibold transition-colors', on ? 'text-onhl' : 'opacity-70 hover:opacity-100')}>
                {on && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-full bg-hl" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <Icon size={20} strokeWidth={on ? 2.4 : 1.8} className="relative" /><span className="relative">{t(LABEL[k])}</span>
              </button>
            ); })}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-full bg-black/20 p-2 pr-4">
          <Avatar name={me.firstName} size={40} />
          <div className="min-w-0"><p className="truncate text-sm font-bold">{me.firstName ?? 'LIFE'}</p>{me.username && <p className="truncate text-xs opacity-60">@{me.username}</p>}</div>
        </div>
      </div>
    </aside>
  );
}
