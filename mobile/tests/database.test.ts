import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import type { Level, Report } from '@/backend/types';
import { VENUES } from '@/data/venues';
import { levelsFromReports } from '@/lib/reports';

// Run with supabase/tests/local.sh. Skipped otherwise, because it needs a throwaway database.
const sql = (q: string) => execFileSync('psql', ['-qXAt', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
/** Calls a function the way person n's phone would. */
const as = (n: number, call: string) => sql(`set role authenticated; set request.jwt.sub = '${id(n)}'; select public.${call}`);
const json = (n: number, call: string) => JSON.parse(as(n, call));
const fails = (f: () => unknown) => { try { f(); return ''; } catch (e) { return String((e as { stderr: string }).stderr); } };
const join = (n: number, name = `P${n}`) => { sql(`insert into auth.users values ('${id(n)}')`); as(n, `sign_up('${name}')`); };
const [v, far] = [VENUES[0], VENUES.find(x => x.region === 'gc')!];
const spot = (x: { lat: number; lng: number }, accuracy = 20) => `${x.lat}, ${x.lng}, ${accuracy}`;
const level = (n: number, venue: string) => json(n, 'levels()').find((l: { venueId: string }) => l.venueId === venue);
const befriend = (a: number, b: number) => { const c = as(a, 'new_code()'); as(b, `add_by_code('${c}')`); as(a, `respond('${id(b)}', true)`); };

describe.runIf(process.env.DATABASE_TESTS)('database', () => {
  it('keeps strangers and signed-out phones out', () => {
    expect(fails(() => sql('set role anon; select public.levels()'))).toContain('permission denied');
    expect(fails(() => as(999, 'levels()'))).toContain('not signed up');
    join(1);
    for (const t of ['profiles', 'live', 'reports', 'presence', 'friend_codes']) expect(fails(() => sql(`set role authenticated; select * from private.${t}`))).toContain('permission denied');
    for (const f of ['morning()', 'uid()', `are_friends('${id(1)}', '${id(1)}')`]) expect(fails(() => sql(`set role authenticated; select private.${f}`))).toContain('permission denied');
  });

  it('only takes a report from the venue', () => {
    expect(fails(() => as(1, `report('${v.id}', 2, ${spot(far)})`))).toContain('not at the venue');
    expect(fails(() => as(1, `report('${v.id}', 2, ${spot(v, 5000)})`))).toContain('not at the venue');
    expect(fails(() => as(1, `report('${v.id}', 2, null, null, null)`))).toContain('not at the venue');
    expect(fails(() => as(1, `report('${v.id}', 9, ${spot(v)})`))).toContain('check constraint');
    as(1, `report('${v.id}', 1, ${spot(v)})`);
    expect(level(1, v.id)).toMatchObject({ level: 1, source: 'report', trend: null });
    expect(JSON.stringify(json(1, 'levels()'))).not.toContain(id(1));
  });

  it('needs two customers for Packed, and staff never count as one', () => {
    join(2); join(3); sql(`insert into private.venue_staff values ('${id(2)}', '${far.id}'), ('${id(3)}', '${far.id}')`);
    as(2, `report('${far.id}', 4, ${spot(far)})`); as(3, `report('${far.id}', 4, ${spot(far)})`);
    expect(level(1, far.id)).toMatchObject({ level: 3, source: 'venue' });
    as(1, `report('${far.id}', 1, ${spot(far)})`);
    expect(level(1, far.id)).toMatchObject({ level: 1, source: 'report' });
    join(4); as(4, `report('${far.id}', 4, ${spot(far)})`); as(1, `report('${far.id}', 4, ${spot(far)})`);
    expect(level(1, far.id).level).toBe(4);
  });

  it('gives the same levels as the app\'s own rules, on random reports', () => {
    const at = VENUES.slice(100, 160), now = Date.now(), want: Report[] = [];
    let seed = 7; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    sql(`insert into auth.users select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid from generate_series(1000, 1009) n; insert into private.profiles (id, name) select id, 'x' from auth.users where id >= '${id(1000)}'`);
    sql(`insert into private.venue_staff select '${id(1009)}', id from private.venues; insert into private.venue_staff select '${id(1008)}', id from private.venues`);
    for (const x of at) for (let p = 1000; p < 1010; p++) if (rnd(2)) want.push({ venueId: x.id, by: id(p), level: (1 + rnd(4)) as Level, at: now - (rnd(50) * 60 + 30) * 1000, from: p >= 1008 ? 'venue' : 'customer' });
    sql(`insert into private.reports values ${want.map(r => `('${r.by}', '${r.venueId}', ${r.level}, to_timestamp(${r.at / 1000}))`).join(',')}`);
    const ids = new Set(at.map(x => x.id)), plain = (l: { venueId: string; level: number; trend: number | null; updatedAt: number; source: string }[]) => l.filter(x => ids.has(x.venueId)).map(x => [x.venueId, x.level, x.trend, Math.round(x.updatedAt / 1000), x.source].join()).sort();
    const got = plain(json(1, 'levels()'));
    expect(got.length).toBeGreaterThan(50);
    expect(got).toEqual(plain(levelsFromReports(want, Date.now())));
  });

  it('shows a phone count from 20 phones, never 19, and never keeps the spot', () => {
    const x = VENUES[300];
    sql(`insert into auth.users select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid from generate_series(2000, 2018) n; insert into private.profiles (id, name) select id, 'x' from auth.users where id >= '${id(2000)}'; insert into private.presence (user_id, venue_id) select id, '${x.id}' from private.profiles where id >= '${id(2000)}'`);
    expect(level(1, x.id)).toBeUndefined();
    as(1, `count_me(${spot(x)})`);
    const counted = sql(`select venue_id from private.presence where user_id = '${id(1)}'`);
    expect(counted).toBeTruthy();
    sql(`update private.presence set venue_id = '${x.id}' where user_id = '${id(1)}'`);
    expect(level(1, x.id)).toMatchObject({ level: 2, source: 'live' });
    as(1, 'count_me(-27.0, 152.0, 10)');
    expect(sql(`select count(*) from private.presence where user_id = '${id(1)}'`)).toBe('0');
  });

  it('shares a spot with friends only, only while live, and hides silently', () => {
    join(11, 'Ann'); join(12, 'Bo'); join(13, 'Cy');
    const code = as(11, 'new_code()'), hour = `now() + interval '1 hour'`, bo = (n = 11) => json(n, 'circle()').friends.find((f: { name: string }) => f.name === 'Bo');
    expect(json(11, `add_by_code('${code}')`).ok).toBe(false);
    expect(json(12, `add_by_code(' ${code.toLowerCase()} ')`)).toEqual({ ok: true, name: 'Ann' });
    expect(json(13, `add_by_code('${code}')`).ok).toBe(false); // works once
    expect(json(12, 'circle()').friends).toEqual([]); // not until Ann accepts
    as(13, `respond('${id(12)}', true)`); // nobody asked Cy
    expect(json(13, 'circle()').friends).toEqual([]);
    as(11, `respond('${id(12)}', true)`);
    as(12, 'share_position(-27.45, 153.03)');
    expect(bo()).toMatchObject({ live: false, position: null });
    as(12, `go_live('hour', ${hour})`); as(12, 'share_position(-27.45, 153.03)');
    expect(bo()).toMatchObject({ live: true, position: { lat: -27.45, lng: 153.03 } });
    expect(JSON.stringify(json(13, 'circle()'))).not.toContain('153.03');
    as(12, `set_hidden('${id(11)}', true)`);
    expect(bo()).toMatchObject({ live: false, until: null, position: null });
    as(12, `set_hidden('${id(11)}', false)`);
    sql(`update private.live set until = now() - interval '1 second' where user_id = '${id(12)}'`);
    expect(bo()).toMatchObject({ live: false, position: null });
    as(12, `go_live('hour', ${hour})`); as(12, 'stop_live()');
    expect(sql(`select count(*) from private.live where user_id = '${id(12)}'`)).toBe('0');
    expect(fails(() => as(12, `go_live('hour', null)`))).toContain('bad end time');
  });

  it('blocks both ways without telling the other person', () => {
    join(21, 'Di'); join(22, 'Ed'); befriend(21, 22);
    as(21, `block('${id(22)}')`);
    expect(json(22, 'circle()')).toEqual({ friends: [], requests: [], blocked: [] });
    expect(json(21, 'circle()').blocked).toEqual([{ id: id(22), name: 'Ed' }]);
    const wrong = json(22, `add_by_code('NOPE')`), code = as(21, 'new_code()');
    expect(json(22, `add_by_code('${code}')`)).toEqual(wrong);
    as(22, `block('${id(1)}')`); // a stranger's id must not reveal a name
    expect(json(22, 'circle()').blocked).toEqual([]);
  });

  it('forgets last night at 6 am, and forgets you when you delete your account', () => {
    sql('select private.morning()');
    expect(sql('select (select count(*) from private.reports) + (select count(*) from private.presence)')).toBe('0');
    as(12, `go_live('always', null)`); as(12, 'delete_account()');
    expect(sql(`select (select count(*) from auth.users where id = '${id(12)}') + (select count(*) from private.live where user_id = '${id(12)}') + (select count(*) from private.friends where '${id(12)}' in (a, b))`)).toBe('0');
  });
});
