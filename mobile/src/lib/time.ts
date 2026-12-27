export type Span = 'hour' | 'three' | 'tonight' | 'always';
export const SPANS: { id: Span; label: string }[] = [{ id: 'hour', label: '1 hour' }, { id: 'three', label: '3 hours' }, { id: 'tonight', label: 'Tonight' }, { id: 'always', label: 'Always' }];
const HOUR = 3600_000;

/** The next 6 am on the phone's clock. A night runs from 6 am to 6 am. */
export function next6am(now: number): number {
  const d = new Date(now);
  d.setHours(6, 0, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}
/** When sharing stops, or null for "always". */
export const spanEnd = (s: Span, now: number): number | null => (s === 'hour' ? now + HOUR : s === 'three' ? now + 3 * HOUR : s === 'tonight' ? next6am(now) : null);
/** The same all night, and different the next night. Used to ask about friends only once a night. */
export const nightKey = (now: number) => String(next6am(now));

export function clock(t: number): string {
  const d = new Date(t), h = d.getHours(), m = d.getMinutes();
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`;
}
export const dayClock = (t: number) => `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(t).getDay()]} ${clock(t)}`;
export function ago(t: number, now: number): string {
  const m = Math.max(0, Math.round((now - t) / 60_000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : `${Math.floor(m / 1440)} days ago`;
}
