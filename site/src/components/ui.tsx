import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import clsx from 'clsx';
import { haptic, tg } from '../lib/telegram';
import { useUI } from '../store/ui';
import { useT } from '../lib/i18n';

/* ---------- Button / IconButton ---------- */
type Variant = 'primary' | 'soft' | 'ghost' | 'danger' | 'inverse' | 'lime';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-accent text-onaccent',
  lime: 'bg-hl text-onhl',
  inverse: 'bg-oninverse text-inverse',
  soft: 'bg-card2 text-ink',
  ghost: 'bg-transparent text-muted',
  danger: 'bg-danger/12 text-danger',
};
export function Button({ variant = 'primary', className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...p}
      onClick={(e) => { haptic('tap'); p.onClick?.(e); }}
      className={clsx('inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold tracking-[-0.005em] transition duration-150 ease-out active:scale-[.97] disabled:opacity-45 disabled:active:scale-100', VARIANT[variant], className)}
    >{children}</button>
  );
}
export function IconButton({ label, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button {...p} aria-label={label} title={label} onClick={(e) => { haptic('tap'); p.onClick?.(e); }}
      className={clsx('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card2 text-ink transition duration-150 active:scale-90', className)}>{children}</button>
  );
}

/* ---------- Surfaces ---------- */
export const Card = ({ className, children, tone = 'surface', ...p }: { tone?: 'surface' | 'inverse' | 'lime' | 'flat'; className?: string; children: ReactNode } & HTMLAttributes<HTMLDivElement>) => (
  <div {...p} className={clsx('relative rounded-[28px]',
    tone === 'surface' && 'bg-card shadow-soft', tone === 'flat' && 'border border-line',
    tone === 'inverse' && 'bg-inverse text-oninverse shadow-lift', tone === 'lime' && 'bg-hl text-onhl', className)}>{children}</div>
);
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={clsx('skeleton', className)} />;

export function SectionHeading({ title, aside, className }: { title: string; aside?: ReactNode; className?: string }) {
  return (
    <div className={clsx('flex items-baseline justify-between gap-3 px-1', className)}>
      <h2 className="display text-[22px]">{title}</h2>
      {aside && <div className="caption">{aside}</div>}
    </div>
  );
}

export function EmptyState({ art, icon, title, hint, action }: { art?: ReactNode; icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      {art ? <div className="mb-2 h-28 w-28 float">{art}</div> : icon && <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-card2 text-muted">{icon}</div>}
      <p className="display text-[22px]">{title}</p>
      {hint && <p className="max-w-[26ch] text-sm text-muted">{hint}</p>}
      {action && <div className="mt-3 w-full max-w-xs">{action}</div>}
    </div>
  );
}
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useT();
  return <EmptyState icon={<X size={24} />} title={t('errors.generic')} action={<Button variant="soft" onClick={onRetry}>{t('common.retry')}</Button>} />;
}

/* ---------- Navigation-like controls ---------- */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label?: string }) {
  return (
    <div role="tablist" aria-label={label} className="relative flex gap-1 rounded-full bg-card p-1 shadow-soft">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={o.value === value} onClick={() => { haptic('select'); onChange(o.value); }}
          className={clsx('relative min-h-10 flex-1 rounded-full px-3 text-[13px] font-bold transition-colors duration-200', o.value === value ? 'text-onaccent' : 'text-muted')}>
          {o.value === value && <motion.span layoutId={`seg-${label ?? 'x'}`} className="absolute inset-0 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return <button onClick={() => { haptic('select'); onClick?.(); }} aria-pressed={active} className={clsx('min-h-10 shrink-0 rounded-full px-4 text-[13px] font-semibold transition duration-150 active:scale-95', active ? 'bg-accent text-onaccent' : 'bg-card text-muted shadow-soft')}>{children}</button>;
}

/* ---------- Form ---------- */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="caption mb-1.5 block">{label}</span>{children}</label>;
}
const inputCls = 'min-h-13 w-full rounded-[18px] border border-transparent bg-card2 px-4 text-[16px] text-ink outline-none transition placeholder:text-muted/70 focus:border-ink/40';
export const TextInput = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(inputCls, p.className)} />;
export const TextArea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(inputCls, 'min-h-28 py-3.5', p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(inputCls, 'appearance-none bg-no-repeat pr-10', p.className)} style={{ backgroundImage: 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'16\' height=\'16\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2392968a\' stroke-width=\'2.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'><path d=\'m6 9 6 6 6-6\'/></svg>")', backgroundPosition: 'right 14px center' }} />;

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => { haptic('select'); onChange(!checked); }}
      className={clsx('relative h-8 w-14 shrink-0 rounded-full transition-colors duration-200', checked ? 'bg-hl' : 'bg-card2')}>
      <span className={clsx('absolute top-1 h-6 w-6 rounded-full shadow transition-all duration-200', checked ? 'left-7 bg-onhl' : 'left-1 bg-muted')} />
    </button>
  );
}

/* ---------- Sheet / Modal ---------- */
/** Нижняя шторка на mobile и центрированная модалка на desktop. Esc, свайп вниз, кнопка «Назад» Telegram, возврат фокуса. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useT();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    tg?.BackButton.show(); tg?.BackButton.onClick(onClose);
    ref.current?.focus();
    return () => { window.removeEventListener('keydown', esc); tg?.BackButton.offClick(onClose); tg?.BackButton.hide(); prev?.focus?.(); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 backdrop-blur-[2px]" style={{ background: 'var(--scrim)' }} onClick={onClose} aria-hidden />
          <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id}
            className="safe-bottom relative max-h-[92dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[36px] bg-bg px-5 pb-6 pt-3 shadow-lift outline-none lg:rounded-[36px] lg:pb-8"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 34, stiffness: 340 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.4 }} onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) onClose(); }}>
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line lg:hidden" aria-hidden />
            <div className="mb-5 flex items-center justify-between">
              <h2 id={id} className="display text-[30px]">{title}</h2>
              <IconButton label={t('common.cancel')} onClick={onClose}><X size={18} /></IconButton>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4" style={{ paddingTop: 'calc(var(--safe-top) + 12px)' }} role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((x) => (
          <motion.div key={x.id} initial={{ opacity: 0, y: -16, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={clsx('rounded-full px-5 py-2.5 text-sm font-bold shadow-lift', x.tone === 'error' ? 'bg-danger text-obsidian' : 'bg-hl text-onhl')}>{x.text}</motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
