import { VENUES } from '@/data/venues';
import { bestLevels, levelsFromReports } from '@/lib/reports';
import { next6am } from '@/lib/time';
import type { Backend, Circle, Friend, Level, Listing, LiveLevel, MyLive, Report } from './types';

// Sample data, so the app can be tried before there is a database. Every crowd
// level and every friend here is made up, and the app says so on screen.
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };
const BUSY: Record<string, Level> = { 'the-beat-megaclub': 4, 'the-wickham': 3, 'cloudland': 4, 'sportsman-hotel': 3, 'felons-brewing-co': 2 };

export function demoLevels(now: number, mine: Report[] = []): LiveLevel[] {
  const reports = [...mine];
  const rest = VENUES.flatMap((v): LiveLevel[] => {
    const h = hash(v.id), fixed = BUSY[v.id];
    if (!fixed && h % 100 >= 48) return [];
    const roll = (h >>> 8) % 100;
    const level = fixed ?? ((roll < 34 ? 1 : roll < 64 ? 2 : roll < 87 ? 3 : 4) as Level);
    const updatedAt = now - (1 + ((h >>> 20) % 14)) * 60_000, kind = fixed ? 0 : h % 5;
    if (kind === 2 && level < 4) { reports.push({ venueId: v.id, level, at: updatedAt, by: 'staff', from: 'venue' }); return []; }
    if (kind < 3) { for (const by of ['a', 'b']) reports.push({ venueId: v.id, level, at: updatedAt, by, from: 'customer' }); return []; }
    return [{ venueId: v.id, level, trend: (((h >>> 16) % 3) - 1) as -1 | 0 | 1, updatedAt, source: kind === 3 ? 'live' : 'estimate' }];
  });
  return bestLevels(levelsFromReports(reports, now), rest);
}

export function demoBackend(): Backend {
  const t0 = Date.now(), min = 60_000;
  const friend = (id: string, name: string, lat: number, lng: number, ago: number, hours: number): Friend => ({ id, name, hiddenFrom: false, live: true, until: t0 + hours * 60 * min, position: { lat, lng, at: t0 - ago * min } });
  const jordan = friend('jordan', 'Jordan', -27.45771, 153.03579, 1, 5);
  let name: string | null = null, mine: Report[] = [];
  let live: MyLive = { on: false, span: 'tonight', until: null, since: null };
  let circle: Circle = { friends: [friend('sam', 'Sam', -27.45797, 153.03467, 1, 2), friend('priya', 'Priya', -27.45889, 153.03474, 2, 6), friend('alex', 'Alex', -27.45903, 153.03449, 38, 4)], requests: [{ id: 'jordan', name: 'Jordan' }], blocked: [] };
  const without = <T extends { id: string }>(l: T[], id: string) => l.filter(x => x.id !== id);
  return {
    mode: 'demo',
    me: async () => name,
    signUp: async n => { name = n; },
    deleteAccount: async () => { name = null; mine = []; live = { on: false, span: 'tonight', until: null, since: null }; circle = { friends: [], requests: [], blocked: [] }; },
    levels: async () => demoLevels(Date.now(), mine),
    // No real venue appears in a sample ad, because none has agreed to one.
    promos: async () => [
      { id: 'sample-list', slot: 'list', region: null, title: 'Your event here', line: 'A venue could promote tonight\'s event in this spot.', venueId: null },
      { id: 'sample-map', slot: 'map', region: null, title: 'Your venue here', line: 'Sample ad spot', venueId: null },
    ],
    listings: async () => {
      const six = next6am(Date.now()), at = (h: number) => six - (30 - h) * 60 * min; // hours after midnight on the night's first day
      const item = (id: string, kind: Listing['kind'], title: string, detail: string, from: number, to: number, promoted = false): Listing => ({ id, region: null, venueId: null, venueName: 'Sample venue', kind, title, detail, starts: at(from), ends: at(to), promoted });
      return [
        item('1', 'event', 'Drag show and DJs', 'Two shows, then DJs until close.', 21, 27, true), item('2', 'food', 'Late kitchen', 'Full menu until midnight.', 18, 24),
        item('3', 'event', 'Live band in the courtyard', 'Three local acts.', 19.5, 23), item('4', 'entry', 'Free entry before 10 pm', 'Show this listing at the door.', 20, 22), item('5', 'event', 'Karaoke', 'Sign up at the bar from 8 pm.', 20.5, 25),
      ];
    },
    countMe: async () => {},
    // The sample version takes a report from anywhere, so it can be tried at home.
    report: async (venueId, level) => { mine = [...mine.filter(r => r.venueId !== venueId), { venueId, level, at: Date.now(), by: 'me', from: 'customer' }]; },
    circle: async () => circle,
    myLive: async () => (live.until && live.until < Date.now() ? (live = { ...live, on: false }) : live),
    goLive: async (span, until) => { live = { on: true, span, until, since: Date.now() }; },
    stopLive: async () => { live = { ...live, on: false }; },
    sharePosition: async () => {},
    setHidden: async (id, hidden) => { circle = { ...circle, friends: circle.friends.map(f => (f.id === id ? { ...f, hiddenFrom: hidden } : f)) }; },
    respond: async (id, accept) => { circle = { ...circle, requests: without(circle.requests, id), friends: accept && id === 'jordan' ? [...circle.friends, jordan] : circle.friends }; },
    block: async id => { const p = circle.friends.find(f => f.id === id) ?? circle.requests.find(f => f.id === id); circle = { friends: without(circle.friends, id), requests: without(circle.requests, id), blocked: p ? [...circle.blocked, { id, name: p.name }] : circle.blocked }; },
    unblock: async id => { circle = { ...circle, blocked: without(circle.blocked, id) }; },
    newCode: async () => 'SAMPLE' + Math.random().toString(36).slice(2, 6).toUpperCase(),
    addByCode: async code => (code.trim() ? { ok: true, name: 'Mia' } : { ok: false, reason: 'Enter a code first.' }),
  };
}
