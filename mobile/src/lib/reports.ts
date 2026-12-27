import type { Level, LiveLevel, Report } from '@/backend/types';

/** After this long a level says nothing about right now, so it is dropped. */
export const STALE = 45 * 60_000;
const RECENT = 15 * 60_000;

/**
 * One level per venue from everyone's taps. Each person counts once, with their latest tap.
 * It takes the middle answer, not the average, so one joker can't drag a venue up or down,
 * and newer taps weigh more. Its time is the newest tap that agrees, so an outvoted tap never makes it look fresh. "Packed" needs two people, because it is the one that sends a crowd.
 * A venue gains from looking busy, so its own taps count only until a customer reports, and never show Packed.
 */
export function levelsFromReports(reports: Report[], now: number): LiveLevel[] {
  const venues = new Map<string, Map<string, Report>>();
  for (const r of reports) {
    if (now - r.at >= STALE || r.at > now + 60_000) continue;
    const people = venues.get(r.venueId) ?? new Map<string, Report>(), old = people.get(r.by);
    if (!old || r.at >= old.at) people.set(r.by, r);
    venues.set(r.venueId, people);
  }
  return [...venues].map(([venueId, people]) => {
    const everyone = [...people.values()], customers = everyone.filter(r => r.from === 'customer');
    const all = customers.length ? customers : everyone, level = middle(all, now), packed = customers.filter(r => r.level === 4).length >= 2;
    const fresh = all.filter(r => now - r.at < RECENT), older = all.filter(r => now - r.at >= RECENT);
    const trend = fresh.length && older.length ? (Math.sign(middle(fresh, now) - middle(older, now)) as -1 | 0 | 1) : null;
    return { venueId, level: level === 4 && !packed ? 3 : level, trend, updatedAt: Math.max(...all.filter(r => r.level === level).map(r => r.at)), source: customers.length ? 'report' : 'venue' };
  });
}
function middle(reports: Report[], now: number): Level {
  const weight = (r: Report) => 1 - 0.75 * Math.max(0, now - r.at) / STALE, sorted = [...reports].sort((a, b) => a.level - b.level);
  const half = sorted.reduce((n, r) => n + weight(r), 0) / 2;
  let sum = 0;
  for (const r of sorted) if ((sum += weight(r)) >= half) return r.level;
  return sorted[sorted.length - 1].level;
}

/** Customers in the room beat a phone count, which beats the venue's own word, which beats an estimate. */
export function bestLevels(...sources: LiveLevel[][]): LiveLevel[] {
  const rank = { report: 0, live: 1, venue: 2, estimate: 3 }, best = new Map<string, LiveLevel>();
  for (const l of sources.flat()) { const b = best.get(l.venueId); if (!b || rank[l.source] < rank[b.source]) best.set(l.venueId, l); }
  return [...best.values()];
}

type Point = { lat: number; lng: number };
export function metres(a: Point, b: Point): number {
  const rad = Math.PI / 180, x = (b.lng - a.lng) * Math.cos(((a.lat + b.lat) / 2) * rad), y = b.lat - a.lat;
  return Math.hypot(x, y) * rad * 6_371_000;
}
/** Phones are vague indoors, so this allows for the phone's own error, up to a limit. */
export const atVenue = (me: Point & { accuracy: number }, venue: Point) => me.accuracy <= 100 && metres(me, venue) <= 60 + Math.min(me.accuracy, 50);
