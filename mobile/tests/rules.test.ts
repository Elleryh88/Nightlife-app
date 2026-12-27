import { describe, expect, it } from 'vitest';
import { demoBackend, demoLevels } from '@/backend/demo';
import type { Friend, Level, Listing, Report } from '@/backend/types';
import { VENUES } from '@/data/venues';
import { friendStatus } from '@/lib/friend';
import { tonightOnly } from '@/lib/listings';
import { atVenue, bestLevels, levelsFromReports, STALE } from '@/lib/reports';
import { nightKey, spanEnd } from '@/lib/time';
import { glow, STRENGTH } from '../map/heat.js';

const at = (d: number, h: number, m = 0) => new Date(2027, 0, d, h, m).getTime();
const peak = (g: Float32Array) => g.reduce((a, b) => Math.max(a, b), 0);

describe('sharing times', () => {
  it('ends "tonight" at the next 6 am, before and after midnight', () => {
    expect(spanEnd('tonight', at(2, 22))).toBe(at(3, 6));
    expect(spanEnd('tonight', at(3, 2))).toBe(at(3, 6));
    expect(spanEnd('always', at(3, 2))).toBeNull();
  });
  it('treats 11 pm and 2 am as one night, and the next evening as another', () => {
    expect(nightKey(at(2, 23))).toBe(nightKey(at(3, 2)));
    expect(nightKey(at(2, 23))).not.toBe(nightKey(at(3, 23)));
  });
});

describe('heat', () => {
  it('peaks at the level, whatever the venue', () => { for (const l of [1, 2, 3, 4]) expect(peak(glow('cloudland', l, []))).toBeCloseTo(STRENGTH[l], 1); });
  it('stops a packed venue glowing over the bar next door', () => {
    const g = glow('cloudland', 4, [[20, 0]]), n = Math.sqrt(g.length), col = Math.round((20 / 84 + 0.5) * n), row = n / 2;
    expect(g[row * n + col]).toBeLessThan(0.1);
  });
  it('fades out before its edge, so it is never cut straight', () => { const g = glow('the-wickham', 4, []), n = Math.sqrt(g.length); for (let i = 0; i < n; i++) expect(g[i]).toBeLessThan(0.001); });
});

describe('reports', () => {
  const now = at(2, 22), tap = (by: string, level: Level, mins = 0): Report => ({ venueId: 'v', by, level, at: now - mins * 60_000, from: 'customer' });
  const level = (...r: Report[]) => levelsFromReports(r, now)[0]?.level;
  it('shows one person\'s report, but needs two for Packed', () => {
    expect(level(tap('a', 1))).toBe(1);
    expect(level(tap('a', 4))).toBe(3);
    expect(level(tap('a', 4), tap('b', 4, 10))).toBe(4);
  });
  it('never lets a venue talk itself up', () => {
    const staff = (by: string, l: Level): Report => ({ ...tap(by, l), from: 'venue' });
    expect(levelsFromReports([staff('s', 4), staff('t', 4)], now)[0]).toMatchObject({ level: 3, source: 'venue' });
    expect(level(staff('s', 4), tap('a', 4))).toBe(3);
    expect(levelsFromReports([staff('s', 4), staff('t', 4), tap('a', 1, 20)], now)[0]).toMatchObject({ level: 1, source: 'report' });
  });
  it('is dated by the newest tap that agrees with it', () => {
    expect(levelsFromReports([tap('a', 4, 14), tap('b', 4, 14), tap('c', 1)], now)[0]).toMatchObject({ level: 4, updatedAt: now - 14 * 60_000 });
  });
  it('counts each person once, with their latest tap', () => {
    expect(level(tap('a', 4), tap('a', 4, 5))).toBe(3);
    expect(level(tap('a', 1), tap('a', 3, 20))).toBe(1);
  });
  it('is not moved by one joker, and follows newer taps when people disagree', () => {
    expect(level(tap('a', 4), tap('b', 4, 5), tap('c', 4, 5), tap('joker', 1))).toBe(4);
    expect(level(tap('a', 1), tap('b', 3, 30))).toBe(1);
    expect(level(tap('a', 3), tap('b', 1, 30))).toBe(3);
  });
  it('drops reports after 45 minutes and says when a venue is filling up', () => {
    expect(level({ ...tap('a', 2), at: now - STALE })).toBeUndefined();
    expect(levelsFromReports([tap('a', 1, 30), tap('b', 3)], now)[0].trend).toBe(1);
    expect(levelsFromReports([tap('a', 3)], now)[0].trend).toBeNull();
  });
  it('puts reports ahead of phone counts, and phone counts ahead of estimates', () => {
    const l = (source: 'report' | 'live' | 'estimate') => [{ venueId: 'v', level: 2 as Level, trend: null, updatedAt: now, source }];
    expect(bestLevels(l('estimate'), l('live'), l('report'))[0].source).toBe('report');
    expect(bestLevels(l('estimate'), l('live'))[0].source).toBe('live');
  });
  it('only accepts a report from the venue', () => {
    const v = { lat: -27.4585, lng: 153.0342 }, away = (m: number, accuracy: number) => ({ lat: v.lat + m / 111_195, lng: v.lng, accuracy });
    expect(atVenue(away(40, 20), v)).toBe(true);
    expect(atVenue(away(150, 20), v)).toBe(false);
    expect(atVenue(away(0, 500), v)).toBe(false);
  });
  it('changes a sample venue when you report on it', async () => {
    const b = demoBackend(), quiet = VENUES.find(v => !demoLevels(Date.now()).some(l => l.venueId === v.id))!;
    await b.report(quiet.id, 2, null);
    expect((await b.levels()).find(l => l.venueId === quiet.id)).toMatchObject({ level: 2, source: 'report' });
  });
});

describe("what's on", () => {
  const item = (id: string, from: number, to: number, promoted = false): Listing => ({ id, region: 'bne', venueId: null, venueName: 'x', kind: 'event', title: 'x', detail: 'x', starts: from, ends: to, promoted });
  it('shows only tonight, hides finished events, and puts paid ones first', () => {
    const now = at(2, 22), all = [item('later', at(2, 23), at(3, 2)), item('over', at(2, 18), at(2, 21)), item('tomorrow', at(3, 20), at(3, 23)), item('paid', at(2, 23, 30), at(3, 1), true)];
    expect(tonightOnly(all, 'bne', now).map(x => x.id)).toEqual(['paid', 'later']);
    expect(tonightOnly(all, 'gc', now)).toEqual([]);
  });
});

describe('friends', () => {
  const f: Friend = { id: 'a', name: 'A', hiddenFrom: false, live: true, until: null, position: { lat: 0, lng: 0, at: at(2, 22) } };
  it('says when a phone has gone quiet instead of showing an old spot as live', () => {
    expect(friendStatus(f, at(2, 22, 5)).stale).toBe(false);
    expect(friendStatus(f, at(2, 23)).text).toBe('No signal. Last seen 1 hr ago');
    expect(friendStatus({ ...f, live: false, position: null }, at(2, 22)).text).toBe('Not live');
  });
  it('removes a blocked friend from the map and lets you undo it', async () => {
    const b = demoBackend();
    await b.block('sam');
    expect((await b.circle()).friends.some(x => x.id === 'sam')).toBe(false);
    await b.unblock('sam');
    expect((await b.circle()).blocked).toEqual([]);
  });
});

describe('venues', () => {
  it('has unique ids, a type and a place in south-east Queensland', () => {
    expect(new Set(VENUES.map(v => v.id)).size).toBe(VENUES.length);
    for (const v of VENUES) { expect(v.types.length).toBeGreaterThan(0); expect(v.lat).toBeGreaterThan(-28.3); expect(v.lat).toBeLessThan(-26.2); expect(v.lng).toBeGreaterThan(152.7); expect(v.lng).toBeLessThan(153.7); }
  });
  it('only gives sample levels to real venues', () => { const ids = new Set(VENUES.map(v => v.id)); for (const l of demoLevels(0)) expect(ids.has(l.venueId)).toBe(true); });
});
