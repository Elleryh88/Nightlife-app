import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { backend } from '@/backend';
import { REGIONS, typeText, VENUES, venueById, type RegionId } from '@/data/venues';
import { friendStatus } from '@/lib/friend';
import { ago, clock, dayClock } from '@/lib/time';
import { LiveMap } from '@/map/live-map';
import type { MapHandle, MapMessage } from '@/map/types';
import { useStore } from '@/store';
import { color, font, LEVELS } from '@/theme';
import { FriendsAsk } from '@/ui/friends-ask';
import { Icon } from '@/ui/icons';
import { Button, Card, directions, friendColor, IconButton, LocationOff, PromoCard, T, TypeChips } from '@/ui/kit';

export default function MapScreen() {
  const st = useStore(), router = useRouter(), inset = useSafeAreaInsets(), focused = useIsFocused();
  const map = useRef<MapHandle>(null), [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const [view, setView] = useState({ unnamed: 0, zoom: 15 }), [asking, setAsking] = useState<string | null>(null), [choosing, setChoosing] = useState(false), [hideAd, setHideAd] = useState(false);
  const { focus, setFocus, levels, types, circle, me, region, setRegion, now } = st;
  const top = inset.top + 118;

  useEffect(() => { if (ready) map.current?.send({ type: 'venues', venues: VENUES.map(v => ({ id: v.id, name: v.name, lat: v.lat, lng: v.lng, types: v.types })) }); }, [ready]);
  useEffect(() => { if (ready) map.current?.send({ type: 'levels', levels: Object.fromEntries([...levels].map(([id, l]) => [id, l.level])), estimates: [...levels.values()].filter(l => l.source === 'estimate').map(l => l.venueId) }); }, [ready, levels]);
  useEffect(() => { if (ready) map.current?.send({ type: 'types', types }); }, [ready, types]);
  useEffect(() => { if (ready) map.current?.send({ type: 'me', at: me ? [me.lng, me.lat] : null }); }, [ready, me]);
  useEffect(() => { if (ready) map.current?.send({ type: 'pad', pad: { top, bottom: 130, left: 0, right: 0 } }); }, [ready, top]);
  useEffect(() => {
    if (ready) map.current?.send({ type: 'friends', friends: circle.friends.filter(f => f.position).map(f => ({ id: f.id, name: f.name, lat: f.position!.lat, lng: f.position!.lng, color: friendColor(f.id), stale: friendStatus(f, now).stale })) });
  }, [ready, circle, now]);
  useEffect(() => {
    if (!ready || !focused) return;
    map.current?.send({ type: 'select', id: focus?.kind === 'venue' ? focus.id : null });
    if (!focus?.move) return;
    const at = focus.kind === 'venue' ? venueById.get(focus.id) : focus.kind === 'friend' ? circle.friends.find(f => f.id === focus.id)?.position : me;
    if (at) map.current?.send({ type: 'fly', center: [at.lng, at.lat], zoom: 16.8 });
    setFocus({ ...focus, move: false });
  }, [ready, focused, focus, circle, me, setFocus]);

  const onMessage = useCallback((m: MapMessage) => {
    if (m.type === 'ready') setReady(true);
    else if (m.type === 'boot') setReady(false);
    else if (m.type === 'error') setFailed(true);
    else if (m.type === 'view') setView({ unnamed: m.unnamed, zoom: m.zoom });
    else { setAsking(null); setChoosing(false); setFocus(m.type === 'clear' ? null : m.type === 'me' ? { kind: 'me', id: 'me' } : { kind: m.type, id: m.id }); }
  }, [setFocus]);

  const venue = focus?.kind === 'venue' ? venueById.get(focus.id) : undefined, l = venue && levels.get(venue.id);
  const mate = focus?.kind === 'friend' ? circle.friends.find(f => f.id === focus.id) : undefined;
  const promo = hideAd ? undefined : st.promo('map'), close = <IconButton name="close" label="Close" onPress={() => setFocus(null)} style={{ backgroundColor: 'transparent', margin: -8 }} />;

  return (
    <View style={{ flex: 1 }}>
      <LiveMap ref={map} start={REGIONS[region]} onMessage={onMessage} />
      <View pointerEvents="box-none" style={[s.top, { paddingTop: inset.top + 12 }]}>
        <View style={s.titleRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${REGIONS[region].name}. Change area`} onPress={() => setChoosing(c => !c)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, minHeight: 44 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: font.head, fontSize: 23, color: color.text, flexShrink: 1 }}>Tonight {REGIONS[region].in}</Text><Icon name="down" color={color.text} size={20} />
          </Pressable>
          {backend.mode === 'demo' && <T as="tiny">Sample data</T>}
        </View>
        {choosing ? (
          <View style={{ paddingHorizontal: 20, gap: 8, flexDirection: 'row', flexWrap: 'wrap' }}>
            {(Object.keys(REGIONS) as RegionId[]).map(r => <Button key={r} small kind={r === region ? 'main' : 'line'} label={REGIONS[r].name} style={{ backgroundColor: r === region ? color.action : color.bg }} onPress={() => { setRegion(r); setChoosing(false); setFocus(null); map.current?.send({ type: 'fly', center: REGIONS[r].center, zoom: REGIONS[r].zoom }); }} />)}
          </View>
        ) : <TypeChips />}
      </View>

      <View style={[s.side, { top: top + 90 }]}>
        <IconButton style={{ borderWidth: 1, borderColor: color.edge }} name="plus" label="Zoom in" onPress={() => map.current?.send({ type: 'zoom', by: 1 })} />
        <IconButton style={{ borderWidth: 1, borderColor: color.edge }} name="minus" label="Zoom out" onPress={() => map.current?.send({ type: 'zoom', by: -1 })} />
        {me && <IconButton style={{ borderWidth: 1, borderColor: color.edge }} name="locate" label="Go to my location" onPress={() => map.current?.send({ type: 'fly', center: [me.lng, me.lat], zoom: 16.5 })} />}
      </View>

      <View pointerEvents="box-none" style={s.bottom}>
        {!focus && view.unnamed > 0 && <Pressable accessibilityRole="button" onPress={() => map.current?.send({ type: 'zoom', by: 1 })} style={s.more}><Text style={{ fontFamily: font.mid, fontSize: 14, color: color.text }}>{view.unnamed} more {view.unnamed === 1 ? 'name' : 'names'}, zoom in</Text></Pressable>}
        {failed && !ready && <Card><T as="bold">The map couldn't load</T><T as="small">Close the app and open it again. If it keeps happening, update your phone's software.</T></Card>}
        {st.problem && <Card><T as="small">Can't get live updates. Check your internet connection. We'll keep trying.</T></Card>}
        {venue ? (
          <Card>
            <View style={s.row}><View style={{ flex: 1 }}><T as="h2">{venue.name}</T><T as="small">{typeText(venue)}</T></View>{close}</View>
            <View style={s.row}>
              <View style={{ flex: 1 }}><Text style={{ fontFamily: font.head, fontSize: 20, color: LEVELS[l?.level ?? 0].color }}>{LEVELS[l?.level ?? 0].name}</Text><T as="small">{l ? `${{ report: 'Reported', venue: 'Reported by the venue', live: 'Live, updated', estimate: 'Estimate, updated' }[l.source]} ${ago(l.updatedAt, now)}` : st.located ? 'Nobody has reported yet' : 'Turn on location to see live levels'}</T></View>
              <Button small label="See venue" onPress={() => router.push(`/venue/${venue.id}`)} />
            </View>
          </Card>
        ) : mate ? (
          <Card>
            <View style={s.row}><View style={{ flex: 1 }}><T as="h2">{mate.name}</T><T as="small">{friendStatus(mate, now).text}</T></View>{close}</View>
            {asking === mate.id ? (<><T>Block {mate.name}? You won't see each other, and they won't be told.</T>
              <View style={s.row}><Button small label="Block" style={{ flex: 1 }} onPress={async () => { if (await st.act(() => backend.block(mate.id))) setFocus(null); }} /><Button small kind="line" label="Cancel" style={{ flex: 1 }} onPress={() => setAsking(null)} /></View></>
            ) : <View style={s.row}>{mate.position && <Button small label="Get directions" style={{ flex: 1 }} onPress={() => directions(mate.position!)} />}<Button small kind="line" label="Block" onPress={() => setAsking(mate.id)} /></View>}
          </Card>
        ) : focus?.kind === 'me' ? (
          <Card>
            <View style={s.row}><View style={{ flex: 1 }}><T as="h2">You're here</T><T as="small">{st.live.on ? `Friends can see you${st.live.until ? ' until ' + clock(st.live.until) : ''}` : 'Only you can see this dot'}</T></View>{close}</View>
            <Button small kind="line" label={st.live.on ? 'Change or stop sharing' : 'Go live to friends'} onPress={() => { setFocus(null); router.navigate('/friends'); }} />
          </Card>
        ) : !st.located ? <LocationOff /> : (
          <>
            {promo && <PromoCard compact promo={promo} onClose={() => setHideAd(true)} onPress={promo.venueId ? () => setFocus({ kind: 'venue', id: promo.venueId!, move: true }) : undefined} />}
            <View style={s.legend}>
              <View style={s.keys}>{LEVELS.slice(1).map(x => <View key={x.name} style={s.key}><View style={[s.dot, { backgroundColor: x.dot }]} /><Text style={s.keyText}>{x.name}</Text></View>)}</View>
              <View style={s.keys}><Text style={[s.keyText, { fontFamily: font.bold }]}>{dayClock(now)}</Text>
                <View style={s.key}><View style={[s.dot, { borderWidth: 2, borderColor: color.text }]} /><Text style={s.keyText}>Estimate</Text></View><View style={s.key}><View style={[s.dot, { backgroundColor: color.none }]} /><Text style={s.keyText}>No live data</Text></View></View>
            </View>
          </>
        )}
        <Text style={s.credit}>© OpenStreetMap contributors, OpenMapTiles, OpenFreeMap, Overture Maps</Text>
      </View>
      {st.askFriends && <FriendsAsk />}
    </View>
  );
}
const s = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0, gap: 6, paddingBottom: 12, backgroundColor: 'rgba(20,33,44,0.94)' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, gap: 10 },
  side: { position: 'absolute', right: 14, gap: 8 }, bottom: { position: 'absolute', left: 12, right: 12, bottom: 8, gap: 8 }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  more: { alignSelf: 'center', height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.edge, backgroundColor: color.bg, paddingHorizontal: 16, justifyContent: 'center' },
  legend: { backgroundColor: color.bg, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, gap: 8 }, keys: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 11, height: 11, borderRadius: 6 }, keyText: { fontFamily: font.body, fontSize: 13, color: color.text }, credit: { fontFamily: font.body, fontSize: 9, color: '#C9D5DB', paddingLeft: 4, textShadowColor: color.bg, textShadowRadius: 4 },
});
