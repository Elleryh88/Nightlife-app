import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { backend } from '@/backend';
import { matches, REGIONS, VENUES } from '@/data/venues';
import { ago, dayClock } from '@/lib/time';
import { useStore } from '@/store';
import { color, font, LEVELS } from '@/theme';
import { LocationOff, PromoCard, T, TypeChips } from '@/ui/kit';

export default function Busiest() {
  const { levels, types, region, now, located, promo } = useStore(), router = useRouter(), inset = useSafeAreaInsets(), ad = promo('list');
  // Busiest first, then measured before estimated, then newest. Payment is never part of this.
  const rows = useMemo(() => VENUES.filter(v => v.region === region && matches(v, types) && levels.has(v.id)).map(v => ({ v, l: levels.get(v.id)! }))
    .sort((a, b) => b.l.level - a.l.level || Number(a.l.source === 'estimate') - Number(b.l.source === 'estimate') || b.l.updatedAt - a.l.updatedAt), [levels, types, region]);
  return (
    <FlatList style={{ flex: 1, backgroundColor: color.bg }} data={rows} keyExtractor={r => r.v.id} initialNumToRender={14}
      ListHeaderComponent={
        <View style={{ paddingTop: inset.top + 20, gap: 14, paddingBottom: 6 }}>
          <View style={{ paddingHorizontal: 20 }}><T as="h1">Busiest right now</T><T as="small">{REGIONS[region].name}, {dayClock(now)}{backend.mode === 'demo' ? ', sample data' : ''}</T></View>
          <TypeChips />
          {!located && <View style={{ paddingHorizontal: 20 }}><LocationOff /></View>}
          {located && ad && <View style={{ paddingHorizontal: 20 }}><PromoCard promo={ad} onPress={ad.venueId ? () => router.push(`/venue/${ad.venueId}`) : undefined} /></View>}
        </View>}
      ListEmptyComponent={located ? <View style={{ padding: 20, gap: 4 }}><T as="bold">No live levels here yet</T><T as="small">A venue shows up once someone there reports how busy it is. Try another venue type, or check back later tonight.</T></View> : undefined}
      contentContainerStyle={{ paddingBottom: 24 }}
      renderItem={({ item: { v, l } }) => (
        <Pressable accessibilityRole="button" onPress={() => router.push(`/venue/${v.id}`)} style={({ pressed }) => ({ marginHorizontal: 20, paddingVertical: 13, borderBottomWidth: 1, borderColor: '#263B4A', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 14, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1 }}><Text style={{ fontFamily: font.bold, fontSize: 17, color: color.text }}>{v.name}</Text><T as="small">{v.area}</T></View>
          <View style={{ alignItems: 'flex-end' }}><Text style={{ fontFamily: font.bold, fontSize: 15, color: LEVELS[l.level].color }}>{LEVELS[l.level].name}</Text><T as="small">{l.source === 'estimate' ? 'Estimate' : `${{ live: 'Live', report: 'Reported', venue: 'Venue says' }[l.source]}, ${ago(l.updatedAt, now)}`}</T></View>
        </Pressable>)} />
  );
}
