import { useId, type SVGProps } from 'react';

/**
 * Библиотека объектов LIFE. Это процедурные SVG (градиенты, клиппинг, перекрытия) — не рендеры и не фото.
 * Материалы: оливковая керамика, полированный металл, шампань-золото, матовая бумага, стекло.
 * Все id градиентов уникальны на экземпляр (useId), поэтому объекты можно ставить рядом.
 */
const useUid = () => useId().replace(/[^a-zA-Z0-9]/g, '');
type P = SVGProps<SVGSVGElement>;

const Gold = ({ id }: { id: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#f6ead0" /><stop offset=".28" stopColor="#d9c08a" /><stop offset=".55" stopColor="#a78b52" />
    <stop offset=".78" stopColor="#e6d3a2" /><stop offset="1" stopColor="#8a7242" />
  </linearGradient>
);
const Steel = ({ id }: { id: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#f4f7f8" /><stop offset=".3" stopColor="#aeb7bb" /><stop offset=".6" stopColor="#59625f" />
    <stop offset=".82" stopColor="#c9d1d3" /><stop offset="1" stopColor="#6d7774" />
  </linearGradient>
);

/**
 * Главная: сфера, разрезанная на срезы разных материалов (оливковая керамика, шампань-золото, лайм, сталь).
 * Срезы смещены друг относительно друга: «разные области жизни, собранные в одно целое».
 */
type Mat = { side: [string, string][]; top: string };
const MATS: Record<string, Mat> = {
  olive: { side: [['0', '#1d2511'], ['.3', '#7c8d56'], ['.55', '#44532b'], ['1', '#12170b']], top: '#93a46b' },
  gold: { side: [['0', '#6e5c34'], ['.28', '#f4e6c0'], ['.55', '#b79c5e'], ['.8', '#e2cf9c'], ['1', '#6e5c34']], top: '#f6ead0' },
  lime: { side: [['0', '#6c8018'], ['.3', '#f6ffb8'], ['.6', '#ddf77a'], ['1', '#718416']], top: '#f9ffd0' },
  forest: { side: [['0', '#0b0d08'], ['.3', '#4c5a33'], ['.6', '#242e17'], ['1', '#0b0d08']], top: '#5b6a40' },
  steel: { side: [['0', '#3d4543'], ['.3', '#f4f7f8'], ['.6', '#aeb7bb'], ['1', '#4a5250']], top: '#eef2f3' },
};
export function LifeSphere(props: P) {
  const u = useUid();
  const cx = 200, cy = 190, R = 124, k = 0.19;
  // границы срезов сверху вниз; первый и последний — купола
  const cuts = [cy - 50, cy - 14, cy - 2, cy + 34, cy + 44, cy + 78];
  const mats = ['olive', 'olive', 'gold', 'forest', 'lime', 'olive', 'forest'] as const;
  const dx = [0, 9, -11, 7, -9, 11, -5];
  const gap = 3;
  const rx = (y: number) => Math.sqrt(Math.max(R * R - (y - cy) ** 2, 1));
  const n = mats.length;
  const slabs = mats.map((m, i) => {
    const x = cx + dx[i]!;
    const yi = i === 0 ? 0 : cuts[i - 1]!;
    const yj = i === n - 1 ? 0 : cuts[i]! - gap;
    const ri = rx(yi), rj = rx(yj);
    let side: string;
    if (i === 0) side = `M${x - rj} ${yj} A${R} ${R} 0 0 1 ${x + rj} ${yj} A${rj} ${rj * k} 0 0 1 ${x - rj} ${yj} Z`;
    else if (i === n - 1) side = `M${x - ri} ${yi} A${ri} ${ri * k} 0 0 0 ${x + ri} ${yi} A${R} ${R} 0 0 1 ${x - ri} ${yi} Z`;
    else side = `M${x - ri} ${yi} L${x - rj} ${yj} A${rj} ${rj * k} 0 0 0 ${x + rj} ${yj} L${x + ri} ${yi} A${ri} ${ri * k} 0 0 1 ${x - ri} ${yi} Z`;
    return { m, x, yi, ri, side, key: i };
  });
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="LIFE" {...props}>
      <defs>
        {Object.entries(MATS).map(([nm, mt]) => (
          <linearGradient key={nm} id={`${u}${nm}`} x1="0" x2="1" y1="0" y2="0">{mt.side.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>
        ))}
        <radialGradient id={`${u}shadow`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#000" stopOpacity=".55" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${u}orb`} cx=".3" cy=".3" r=".8"><stop offset="0" stopColor="#fbffe0" /><stop offset=".5" stopColor="#ddf77a" /><stop offset="1" stopColor="#869c25" /></radialGradient>
        <linearGradient id={`${u}shade`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".1" /><stop offset=".5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".32" /></linearGradient>
      </defs>
      <ellipse cx="206" cy="384" rx="128" ry="13" fill={`url(#${u}shadow)`} />
      <g transform={`rotate(-9 ${cx} ${cy})`}>
        {[...slabs].reverse().map((s) => (
          <g key={s.key}>
            <path d={s.side} fill={`url(#${u}${s.m})`} />
            <path d={s.side} fill={`url(#${u}shade)`} />
            {s.key > 0 && s.key < n - 1 && <ellipse cx={s.x} cy={s.yi} rx={s.ri} ry={s.ri * k} fill={MATS[s.m]!.top} />}
            {s.key > 0 && s.key < n - 1 && <ellipse cx={s.x} cy={s.yi} rx={s.ri} ry={s.ri * k} fill="none" stroke="#fff" strokeOpacity=".25" />}
          </g>
        ))}
      </g>
      <circle cx="334" cy="74" r="23" fill={`url(#${u}orb)`} />
      <ellipse cx="326" cy="65" rx="8" ry="4.5" fill="#fff" opacity=".75" transform="rotate(-30 326 65)" />
      <circle cx="62" cy="322" r="10" fill={`url(#${u}gold)`} />
    </svg>
  );
}

/** Финансы: стопка монет шампань-золота и монета на ребре. */
export function CoinStack(props: P) {
  const u = useUid();
  const coin = (cx: number, cy: number, rx = 74, ry = 22, h = 14, k = '') => (
    <g key={k}>
      <path d={`M${cx - rx} ${cy} v${h} a${rx} ${ry} 0 0 0 ${rx * 2} 0 v${-h}`} fill={`url(#${u}side)`} />
      {Array.from({ length: 14 }, (_, i) => { const x = cx - rx + 8 + i * ((rx * 2 - 16) / 13); return <line key={i} x1={x} x2={x} y1={cy + ry * 0.35 + 2} y2={cy + h + ry * 0.7} stroke="#5f4d28" strokeOpacity=".22" strokeWidth="1" />; })}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${u}top)`} />
      <ellipse cx={cx} cy={cy} rx={rx - 10} ry={ry - 3.5} fill="none" stroke="#7d6a3f" strokeOpacity=".55" strokeWidth="1.5" />
      <ellipse cx={cx - 14} cy={cy - 4} rx={rx * 0.34} ry={ry * 0.22} fill="#fff" opacity=".35" />
    </g>
  );
  return (
    <svg viewBox="0 0 300 300" role="img" aria-label="Финансы" {...props}>
      <defs>
        <linearGradient id={`${u}side`} x1="0" x2="1"><stop offset="0" stopColor="#7d6a3f" /><stop offset=".25" stopColor="#d9c08a" /><stop offset=".5" stopColor="#a78b52" /><stop offset=".8" stopColor="#e6d3a2" /><stop offset="1" stopColor="#6e5c34" /></linearGradient>
        <radialGradient id={`${u}top`} cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#fbf1d6" /><stop offset=".45" stopColor="#d9c08a" /><stop offset="1" stopColor="#a08448" /></radialGradient>
        <radialGradient id={`${u}sh`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#000" stopOpacity=".45" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <Gold id={`${u}g`} />
      </defs>
      <ellipse cx="150" cy="276" rx="120" ry="16" fill={`url(#${u}sh)`} />
      {coin(138, 232, 78, 22, 14, 'c0')}{coin(142, 212, 76, 21, 14, 'c1')}{coin(134, 192, 78, 22, 14, 'c2')}{coin(140, 172, 76, 21, 14, 'c3')}
      <g transform="rotate(-14 222 150)">
        <ellipse cx="222" cy="140" rx="34" ry="52" fill={`url(#${u}g)`} />
        <ellipse cx="222" cy="140" rx="26" ry="43" fill="none" stroke="#7d6a3f" strokeOpacity=".5" strokeWidth="1.5" />
        <ellipse cx="212" cy="116" rx="9" ry="20" fill="#fff" opacity=".35" />
      </g>
    </svg>
  );
}

/** Задачи: скульптурный чекбокс — оливковая плита с гравировкой. */
export function CheckSculpt(props: P) {
  const u = useUid();
  return (
    <svg viewBox="0 0 240 240" role="img" aria-label="Задачи" {...props}>
      <defs>
        <linearGradient id={`${u}face`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8a9a62" /><stop offset=".45" stopColor="#4c5a33" /><stop offset="1" stopColor="#242e17" /></linearGradient>
        <linearGradient id={`${u}edge`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a2210" /><stop offset="1" stopColor="#0b0d08" /></linearGradient>
        <radialGradient id={`${u}sh`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#000" stopOpacity=".5" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${u}lime`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6ffc0" /><stop offset="1" stopColor="#ddf77a" /></linearGradient>
      </defs>
      <ellipse cx="124" cy="222" rx="86" ry="11" fill={`url(#${u}sh)`} />
      <g transform="rotate(-9 120 120)">
        <rect x="46" y="58" width="146" height="146" rx="38" fill={`url(#${u}edge)`} transform="translate(0 16)" />
        <rect x="46" y="58" width="146" height="146" rx="38" fill={`url(#${u}face)`} />
        <rect x="47" y="59" width="144" height="144" rx="37" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.5" />
        <path d="M82 134 l26 28 l52 -62" fill="none" stroke="#0b0d08" strokeOpacity=".5" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 3)" />
        <path d="M82 134 l26 28 l52 -62" fill="none" stroke={`url(#${u}lime)`} strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Заметки: стопка объёмных бумажных листов. */
export function PaperStack(props: P) {
  const u = useUid();
  const sheet = (rot: number, fill: string, k: string, lines = false) => (
    <g transform={`rotate(${rot} 130 130)`} key={k}>
      <rect x="52" y="30" width="148" height="190" rx="14" fill={fill} />
      <rect x="52.5" y="30.5" width="147" height="189" rx="13.5" fill="none" stroke="#000" strokeOpacity=".08" />
      {lines && <>
        <rect x="74" y="62" width="78" height="9" rx="4.5" fill="#212121" opacity=".82" />
        {[92, 108, 124, 140].map((y, i) => <rect key={y} x="74" y={y} width={[104, 96, 104, 62][i]} height="4" rx="2" fill="#212121" opacity=".22" />)}
        <path d="M200 176 v26 a18 18 0 0 1 -18 18 h-30 z" fill={`url(#${u}fold)`} />
      </>}
    </g>
  );
  return (
    <svg viewBox="0 0 260 260" role="img" aria-label="Заметки" {...props}>
      <defs>
        <linearGradient id={`${u}a`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#faf9f5" /><stop offset="1" stopColor="#dcdcc9" /></linearGradient>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e6ebed" /><stop offset="1" stopColor="#b9c2c4" /></linearGradient>
        <linearGradient id={`${u}c`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ddf77a" /><stop offset="1" stopColor="#a9c23a" /></linearGradient>
        <linearGradient id={`${u}fold`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d4d3bf" /><stop offset="1" stopColor="#f3f2e8" /></linearGradient>
        <radialGradient id={`${u}sh`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#000" stopOpacity=".4" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="132" cy="244" rx="86" ry="10" fill={`url(#${u}sh)`} />
      {sheet(-12, `url(#${u}c)`, 's1')}{sheet(-3, `url(#${u}b)`, 's2')}{sheet(7, `url(#${u}a)`, 's3', true)}
    </svg>
  );
}

/** Календарь: сетка точек с выделенным днём. */
export function CalendarDots(props: P) {
  return (
    <svg viewBox="0 0 260 200" role="img" aria-label="Календарь" {...props}>
      {Array.from({ length: 35 }, (_, i) => { const x = 22 + (i % 7) * 36, y = 20 + Math.floor(i / 7) * 36; return i === 17 ? <circle key={i} cx={x} cy={y} r="13" fill="#ddf77a" /> : <circle key={i} cx={x} cy={y} r="3.5" fill="currentColor" opacity=".45" />; })}
    </svg>
  );
}

/** Логотип-знак: сфера с кольцом, в одну линию. */
export function LogoMark({ size = 26, ...props }: P & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden {...props}>
      <circle cx="16" cy="16" r="9" fill="currentColor" />
      <ellipse cx="16" cy="16" rx="14" ry="5" stroke="currentColor" strokeWidth="1.6" transform="rotate(-24 16 16)" />
    </svg>
  );
}
