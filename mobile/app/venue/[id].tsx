import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { typeText, venueById } from '@/data/venues';
import { ago } from '@/lib/time';
import { useStore } from '@/store';
import { font, LEVELS } from '@/theme';
import { Button, Card, directions, LocationOff, Page, T } from '@/ui/kit';
import { HowBusy } from '@/ui/how-busy';

export default function VenueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), router = useRouter(), { levels, now, located, setFocus } = useStore();
  const v = venueById.get(id), l = levels.get(id), back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!v) return <Page back={back}><T as="h1">Venue not found</T><T>It may have been removed from the map.</T></Page>;
  return (
    <Page back={back}>
      <View><T as="h1">{v.name}</T><T as="small">{typeText(v)}, {v.area}</T>{v.address && <T as="small">{v.address}</T>}</View>
      {!located ? <LocationOff /> : (
        <Card>
          <Text style={{ fontFamily: font.head, fontSize: 36, lineHeight: 42, color: LEVELS[l?.level ?? 0].color }}>{LEVELS[l?.level ?? 0].name}</Text>
          {l?.source === 'report' && <T>Reported by people here, {ago(l.updatedAt, now)}</T>}
          {l?.source === 'venue' && <T>Reported by the venue, {ago(l.updatedAt, now)}. No customers have reported yet.</T>}
          {l?.source === 'live' && <T>Live from phones here, updated {ago(l.updatedAt, now)}</T>}
          {l && l.source !== 'estimate' && l.trend !== null && <T as="small">{['Winding down', 'Holding steady', 'Filling up'][l.trend + 1]}</T>}
          {l?.source === 'estimate' && <T>This is an estimate, not a count. It changes as soon as someone here reports how busy it is.</T>}
          {!l && <T>Nobody has told us how busy it is yet.</T>}
        </Card>)}
      {located && <HowBusy venueId={v.id} />}
      {!v.checked && <T as="small">We're still checking this listing, so ring ahead before you travel.</T>}
      <Button label="Get directions" onPress={() => directions(v)} />
      <Button kind="line" label="Show on the map" onPress={() => { setFocus({ kind: 'venue', id: v.id, move: true }); router.dismissTo('/'); }} />
    </Page>
  );
}
