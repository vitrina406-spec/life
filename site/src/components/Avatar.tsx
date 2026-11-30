import { useState } from 'react';
import { tg } from '../lib/telegram';

export function Avatar({ name, size = 44, className = '' }: { name?: string | null; size?: number; className?: string }) {
  const photo = tg?.initDataUnsafe.user?.photo_url;
  const [failed, setFailed] = useState(false);
  const letter = (name ?? 'L').trim().slice(0, 1).toUpperCase() || 'L';
  return photo && !failed
    ? <img src={photo} alt="" width={size} height={size} onError={() => setFailed(true)} className={`shrink-0 rounded-full object-cover ${className}`} style={{ width: size, height: size }} />
    : <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-hl font-bold text-onhl ${className}`} style={{ width: size, height: size, fontSize: size * 0.42 }}>{letter}</span>;
}
