import type { UiState } from '../types';

type Shared = Pick<UiState, 'facility' | 'level' | 'item'> & { maint?: boolean };

/** Filters live in the URL hash so a view can be shared: #f=2&l=3&i=123 */
export function encodeHash(s: Shared): string {
  const p = new URLSearchParams();
  if (s.facility >= 0) p.set('f', String(s.facility));
  if (s.level > 0) p.set('l', String(s.level));
  if (s.item !== null) p.set('i', String(s.item));
  if (s.maint === false) p.set('m', '0');
  const q = p.toString();
  return q ? `#${q}` : '';
}

export function decodeHash(hash: string, max: { facilities: number; items: number }): Shared {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const int = (k: string) => (p.has(k) && /^\d+$/.test(p.get(k)!) ? Number(p.get(k)) : null);
  const f = int('f');
  const l = int('l');
  const i = int('i');
  return {
    facility: f !== null && f < max.facilities ? f : -1,
    level: l !== null && l >= 1 && l <= 5 ? l : 0,
    item: i !== null && i < max.items ? i : null,
    maint: p.get('m') !== '0',
  };
}
