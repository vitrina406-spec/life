import { animate, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useT } from '../lib/i18n';
import { moneyParts } from '../lib/format';

/** Плавный счётчик. При prefers-reduced-motion показывает итог сразу. */
export function useCountUp(target: number, duration = 0.9) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? target : 0);
  const prev = useRef(reduce ? target : 0);
  useEffect(() => {
    if (reduce) { setV(target); return; }
    const c = animate(prev.current, target, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => { prev.current = x; setV(x); } });
    return () => c.stop();
  }, [target, duration, reduce]);
  return reduce ? target : v;
}

/** Крупная сумма: целая часть — тонким начертанием, копейки и валюта — мелко. */
export function Money({ minor, currency, size = 'figure', animateIt = true, className }: { minor: number; currency: string; size?: 'figure' | 'lead' | 'body'; animateIt?: boolean; className?: string }) {
  const { locale } = useT();
  const cur = useCountUp(minor, 0.9);
  const p = moneyParts(animateIt ? Math.round(cur) : minor, currency, locale);
  const big = size === 'figure';
  return (
    <span className={clsx('num inline-flex items-baseline whitespace-nowrap', size === 'figure' && 'figure', size === 'lead' && 'text-[22px] font-light tracking-[-0.03em]', size === 'body' && 'font-semibold', className)} aria-label={p.label}>
      <span aria-hidden>{p.sign}{p.integer}</span>
      {p.fraction && <span aria-hidden className={clsx(big ? 'ml-0.5 text-[0.36em] font-medium opacity-60' : 'opacity-60')}>{p.decimal}{p.fraction}</span>}
      <span aria-hidden className={clsx(big ? 'ml-2 text-[0.3em] font-semibold tracking-normal opacity-70' : 'ml-1 opacity-70')}>{p.symbol}</span>
    </span>
  );
}

export function Metric({ value, label, tone }: { value: number | string; label: string; tone?: 'danger' }) {
  const counted = useCountUp(typeof value === 'number' ? value : 0, 0.7);
  const n = typeof value === 'number' ? counted : null;
  return (
    <div>
      <p className={clsx('num text-[40px] font-extralight leading-none tracking-[-0.04em]', tone === 'danger' && 'text-danger')}>{n === null ? value : Math.round(n)}</p>
      <p className="caption mt-1.5 leading-tight">{label}</p>
    </div>
  );
}

/** Линейный прогресс с анимацией заполнения. */
export function Progress({ value, className, label }: { value: number; className?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className={clsx('h-1.5 overflow-hidden rounded-full bg-ink/10', className)}>
      <div className="h-full rounded-full bg-current transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Кольцо прогресса (органический индикатор). */
export function Ring({ value, size = 132, stroke = 12, children }: { value: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, value / 100));
  const shown = useCountUp(pct * 100, 0.9);
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(value)}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity=".16" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(shown / 100) * c} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}
