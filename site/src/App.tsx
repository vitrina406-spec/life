import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, WifiOff } from 'lucide-react';
import { applyScheme, initTelegram, systemScheme } from './lib/telegram';
import { useLang, useT } from './lib/i18n';
import { useMe } from './lib/queries';
import { ApiError } from './lib/api';
import { useUI } from './store/ui';
import { Button, EmptyState, Skeleton, Toasts } from './components/ui';
import { Sidebar, TabBar } from './components/Nav';
import { Sheets } from './features/Sheets';
import { Onboarding } from './features/Onboarding';
import { Home } from './features/Home';
import { Plan } from './features/Plan';
import { Finance } from './features/Finance';
import { Analytics } from './features/Analytics';
import { Profile } from './features/Profile';

export function App() {
  const { data: me, error, isLoading, refetch } = useMe();
  const setLang = useLang((s) => s.setLang);
  const tab = useUI((s) => s.tab);
  const { t } = useT();
  const theme = me?.settings.theme ?? 'auto';
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); }, [tab]);

  useEffect(() => { initTelegram(() => theme === 'auto' && applyScheme(systemScheme())); }, [theme]);
  useEffect(() => { applyScheme(theme === 'auto' ? systemScheme() : theme); }, [theme]);
  useEffect(() => { if (me) setLang(me.settings.language); }, [me, setLang]);

  if (isLoading) return <div className="mx-auto max-w-[560px] space-y-3 p-5 safe-top"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-64 rounded-[36px]" /><Skeleton className="h-36" /><Skeleton className="h-28" /></div>;
  if (error || !me) {
    const unauth = error instanceof ApiError && error.status === 401;
    return <div className="safe-top"><EmptyState icon={unauth ? <Lock size={26} /> : <WifiOff size={26} />} title={unauth ? t('errors.unauthorized') : t('errors.network')} action={unauth ? undefined : <Button variant="soft" onClick={() => refetch()}>{t('common.retry')}</Button>} /></div>;
  }
  if (!me.settings.onboardingCompleted) return <><Onboarding me={me} /><Toasts /></>;

  return (
    <div className="h-full lg:grid lg:grid-cols-[296px_minmax(0,1fr)]">
      <Sidebar me={me} />
      <main ref={mainRef} className="safe-top h-full overflow-x-hidden overflow-y-auto overscroll-contain no-scrollbar">
        <div className="mx-auto w-full max-w-[1120px] px-4 pb-36 sm:px-6 lg:px-10 lg:pb-16">
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
              {tab === 'home' && <Home me={me} />}
              {tab === 'plan' && <Plan me={me} />}
              {tab === 'finance' && <Finance me={me} />}
              {tab === 'analytics' && <Analytics me={me} />}
              {tab === 'profile' && <Profile me={me} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <TabBar />
      <Sheets me={me} />
      <Toasts />
    </div>
  );
}
