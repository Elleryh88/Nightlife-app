import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { backend } from '@/backend';
import { friendStatus } from '@/lib/friend';
import { clock, type Span } from '@/lib/time';
import { useStore } from '@/store';
import { color } from '@/theme';
import { Badge, Button, Card, Page, T, Toggle } from '@/ui/kit';
import { SpanPicker } from '@/ui/span-picker';

const WEEK = 7 * 24 * 3600_000;
export default function Friends() {
  const { circle, live, now, openOnly, goLive, stopLive, act, setFocus, located, problem } = useStore(), router = useRouter();
  const [picked, setPicked] = useState<Span | null>(null), [asking, setAsking] = useState<string | null>(null), span = picked ?? live.span;
  const status = !live.on ? 'Off. Friends can\'t see you.' : live.until ? `On until ${clock(live.until)}` : 'On until you turn it off';
  return (
    <Page>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><T as="h1" style={{ flexShrink: 1 }}>Find your friends</T><Button small label="Add" onPress={() => router.push('/add-friend')} /></View>
      {problem && <T as="small" accessibilityLiveRegion="polite">That didn't go through. Check your internet connection and try again.</T>}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><T as="bold">Go live to friends</T><T as="small">{status}</T></View><Toggle on={live.on} label="Go live to friends" onPress={() => (live.on ? stopLive() : goLive(span))} /></View>
        <SpanPicker value={span} onChange={s => { setPicked(s); if (live.on) goLive(s); }} />
        <T as="small">{!located ? 'Location is off in your phone\'s settings, so friends won\'t get your spot.' : live.on && openOnly ? 'Friends only get your spot while the app is open. To share with your phone locked, allow location all the time in your phone\'s settings.' : 'While you\'re live, friends see your exact spot, wherever you are.'}</T>
      </Card>
      {live.on && live.until === null && live.since !== null && now - live.since > WEEK && (
        <Card><T as="bold">Still happy to be always live?</T><T as="small">Your friends have been able to see you for over a week.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}><Button small label="Keep it on" style={{ flex: 1 }} onPress={() => goLive('always')} /><Button small kind="line" label="Turn it off" style={{ flex: 1 }} onPress={stopLive} /></View></Card>)}
      {circle.requests.map(p => (
        <Card key={p.id}><T as="bold">{p.name} wants to be friends</T><T as="small">Accepting doesn't share your location until you go live.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}><Button small label="Accept" style={{ flex: 1 }} onPress={() => act(() => backend.respond(p.id, true))} /><Button small kind="line" label="Decline" style={{ flex: 1 }} onPress={() => act(() => backend.respond(p.id, false))} /></View></Card>))}
      {!circle.friends.length && !circle.requests.length && <View><T as="bold">No friends yet</T><T as="small">Add someone with their code, then you can find each other on a night out.</T></View>}
      <View>
        {circle.friends.map(f => (
          <View key={f.id} style={{ borderTopWidth: 1, borderColor: color.line, paddingVertical: 10, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Badge id={f.id} name={f.name} />
              <Pressable accessibilityRole="button" disabled={!f.position} onPress={() => { setFocus({ kind: 'friend', id: f.id, move: true }); router.navigate('/'); }} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><T as="bold">{f.name}</T><T as="small">{friendStatus(f, now).text}</T></Pressable>
              <View style={{ alignItems: 'flex-end' }}><Toggle on={!f.hiddenFrom} label={`Let ${f.name} see you`} onPress={() => act(() => backend.setHidden(f.id, !f.hiddenFrom))} /><T as="tiny">{f.hiddenFrom ? 'Can\'t see you' : 'Can see you'}</T></View>
            </View>
            {asking === f.id ? <><T as="small">Block {f.name}? You won't see each other, and they won't be told.</T><View style={{ flexDirection: 'row', gap: 8 }}><Button small label="Block" style={{ flex: 1 }} onPress={() => { setAsking(null); act(() => backend.block(f.id)); }} /><Button small kind="line" label="Cancel" style={{ flex: 1 }} onPress={() => setAsking(null)} /></View></>
              : <Pressable accessibilityRole="button" accessibilityLabel={`Block ${f.name}`} onPress={() => setAsking(f.id)} style={{ alignSelf: 'flex-start', marginLeft: 52, minHeight: 32, justifyContent: 'center' }} hitSlop={8}><T as="small" style={{ color: color.link }}>Block</T></Pressable>}
          </View>))}
      </View>
      {!!circle.blocked.length && <View><T as="h2">Blocked</T>{circle.blocked.map(b => <View key={b.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56 }}><T>{b.name}</T><Button small kind="line" label="Unblock" onPress={() => act(() => backend.unblock(b.id))} /></View>)}</View>}
    </Page>
  );
}
