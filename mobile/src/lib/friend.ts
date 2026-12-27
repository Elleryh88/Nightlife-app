import type { Friend } from '@/backend/types';
import { ago, clock } from './time';

const OFFLINE = 15 * 60_000;
export function friendStatus(f: Friend, now: number): { text: string; stale: boolean } {
  if (!f.live || !f.position) return { text: 'Not live', stale: true };
  if (now - f.position.at > OFFLINE) return { text: `No signal. Last seen ${ago(f.position.at, now)}`, stale: true };
  return { text: f.until ? `Live until ${clock(f.until)}` : 'Live, no end time', stale: false };
}
