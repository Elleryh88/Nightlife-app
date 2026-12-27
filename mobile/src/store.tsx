import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { backend, type Circle, type Level, type Listing, type LiveLevel, type MyLive, type Promo } from '@/backend';
import { venueById, type RegionId, type TypeId } from '@/data/venues';
import { askForLocation, locationAllowed, startSharing, stopSharing, whereAmI, type Spot } from '@/lib/location';
import { tonightOnly } from '@/lib/listings';
import { atVenue, STALE } from '@/lib/reports';
import { nightKey, spanEnd, type Span } from '@/lib/time';

const POLL = 30_000;
type Store = {
  ready: boolean; name: string | null; welcomed: boolean; askFriends: boolean; now: number; problem: boolean;
  located: boolean; me: Spot | null; levels: Map<string, LiveLevel>; promo(slot: Promo['slot']): Promo | undefined; listings: Listing[]; circle: Circle; live: MyLive; openOnly: boolean;
  types: TypeId[]; toggleType(t: TypeId | null): void; region: RegionId; setRegion(r: RegionId): void;
  focus: Focus | null; setFocus(f: Focus | null): void;
  finishWelcome(name: string): Promise<void>; answerFriends(): void; goLive(s: Span): Promise<void>; stopLive(): Promise<void>;
  /** What I tapped at each venue. It clears when the report expires. */
  mine: Map<string, Level>; reportAnywhere: boolean; canReport(venueId: string): boolean; report(venueId: string, level: Level): Promise<boolean>;
  act(f: () => Promise<unknown>): Promise<boolean>; deleteAccount(): Promise<void>;
};
export type Focus = { kind: 'venue' | 'friend' | 'me'; id: string; move?: boolean };
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = use(Ctx); if (!s) throw new Error('Store missing'); return s; };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false), [name, setName] = useState<string | null>(null), [welcomed, setWelcomed] = useState(false);
  const [asked, setAsked] = useState<string | null>(null), [now, setNow] = useState(Date.now()), [problem, setProblem] = useState(false);
  const [located, setLocated] = useState(false), [me, setMe] = useState<Spot | null>(null), [raw, setRaw] = useState<LiveLevel[]>([]);
  const [circle, setCircle] = useState<Circle>({ friends: [], requests: [], blocked: [] });
  const [live, setLive] = useState<MyLive>({ on: false, span: 'tonight', until: null, since: null }), [openOnly, setOpenOnly] = useState(false);
  const [types, setTypes] = useState<TypeId[]>([]), [region, setRegion] = useState<RegionId>('bne'), [focus, setFocus] = useState<Focus | null>(null);
  const [promos, setPromos] = useState<Promo[]>([]), [all, setAll] = useState<Listing[]>([]), busy = useRef(false), [reportAnywhere, setAnywhere] = useState(false);
  const [taps, setTaps] = useState<Record<string, { level: Level; at: number }>>({});

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const [l, c, m, p, on, any] = await Promise.all([backend.levels(), backend.circle(), backend.myLive(), backend.promos(), backend.listings(), backend.reportAnywhere()]);
      setPromos(p); setAll(on); setAnywhere(any); setRaw(l); setCircle(c); setLive(m); setProblem(false);
      if (!m.on) await stopSharing();
      const ok = await locationAllowed();
      setLocated(ok);
      const spot = ok ? await whereAmI() : null;
      setMe(spot);
      if (spot) {
        await backend.countMe(spot.lat, spot.lng, spot.accuracy);
        if (m.on) await backend.sharePosition(spot.lat, spot.lng);
      }
    } catch { setProblem(true); } finally { busy.current = false; setNow(Date.now()); }
  }, []);

  useEffect(() => {
    (async () => {
      const [w, a] = await Promise.all([AsyncStorage.getItem('welcomed'), AsyncStorage.getItem('askedNight')]);
      setAsked(a);
      try {
        let n = await backend.me();
        const saved = await AsyncStorage.getItem('name');
        if (!n && w && saved && backend.mode === 'demo') { await backend.signUp(saved); n = saved; }
        setName(n); setWelcomed(!!w && !!n);
      } catch { setWelcomed(!!w); setProblem(true); }
      setReady(true);
    })();
  }, []);

  // Location and crowd counting happen only while the app is open on screen.
  useEffect(() => {
    if (!welcomed) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const run = (s: string) => { clearInterval(timer); if (s === 'active') { refresh(); timer = setInterval(refresh, POLL); } };
    run(AppState.currentState ?? 'active');
    const sub = AppState.addEventListener('change', run);
    return () => { clearInterval(timer); sub.remove(); };
  }, [welcomed, refresh]);

  const act = useCallback(async (f: () => Promise<unknown>) => {
    try { await f(); setCircle(await backend.circle()); setLive(await backend.myLive()); setProblem(false); return true; } catch { setProblem(true); return false; }
  }, []);

  const value = useMemo<Store>(() => {
    const answerFriends = () => { const k = nightKey(Date.now()); setAsked(k); AsyncStorage.setItem('askedNight', k); };
    return {
      ready, name, welcomed, now, problem, located, me, circle, live, openOnly, types, region, setRegion, focus, setFocus, act, answerFriends,
      // No location means no live levels, and an old level is treated as no level.
      levels: new Map(located ? raw.filter(l => now - l.updatedAt < STALE).map(l => [l.venueId, l]) : []),
      mine: new Map(Object.entries(taps).filter(([, r]) => now - r.at < STALE).map(([id, r]) => [id, r.level])),
      reportAnywhere,
      canReport: id => { const v = venueById.get(id); return !!v && (reportAnywhere || (!!me && atVenue(me, v))); },
      async report(id, level) {
        try {
          await backend.report(id, level, me);
          const at = Date.now();
          setTaps(o => ({ ...o, [id]: { level, at } })); setNow(at);
          await backend.levels().then(setRaw).catch(() => {}); // the report is in, so a failed refresh is not a failed report
          return true;
        } catch { return false; }
      },
      promo: slot => promos.find(p => p.slot === slot && (!p.region || p.region === region)),
      listings: tonightOnly(all, region, now),
      askFriends: welcomed && !live.on && circle.friends.length > 0 && asked !== nightKey(now),
      toggleType: t => setTypes(o => (t === null ? [] : o.includes(t) ? o.filter(x => x !== t) : [...o, t])),
      async finishWelcome(n) {
        await backend.signUp(n);
        setLocated(await askForLocation());
        await AsyncStorage.multiSet([['welcomed', '1'], ['name', n]]);
        setName(n); setWelcomed(true);
      },
      async goLive(s) {
        const ok = await act(() => backend.goLive(s, spanEnd(s, Date.now())));
        if (!ok) return;
        setOpenOnly(!(await startSharing()));
        if (me) backend.sharePosition(me.lat, me.lng).catch(() => {});
      },
      async stopLive() { await stopSharing(); await act(() => backend.stopLive()); },
      async deleteAccount() {
        await stopSharing(); await backend.deleteAccount();
        await AsyncStorage.multiRemove(['welcomed', 'name', 'askedNight']);
        setTaps({}); setAsked(null); setName(null); setWelcomed(false);
      },
    };
  }, [ready, name, welcomed, now, problem, located, me, circle, live, openOnly, types, region, focus, act, asked, raw, promos, all, taps, reportAnywhere]);
  return <Ctx value={value}>{children}</Ctx>;
}
