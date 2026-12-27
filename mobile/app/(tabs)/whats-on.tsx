import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { backend } from '@/backend';
import { REGIONS } from '@/data/venues';
import { clock } from '@/lib/time';
import { useStore } from '@/store';
import { color, font } from '@/theme';
import { Page, T } from '@/ui/kit';

const KIND = { event: 'Event', entry: 'Entry deal', food: 'Food special' };
export default function WhatsOn() {
  const { listings, region, now } = useStore(), router = useRouter();
  return (
    <Page>
      <View><T as="h1">What's on tonight</T><T as="small">{REGIONS[region].name}{backend.mode === 'demo' ? ', sample listings' : ''}</T></View>
      {!listings.length && <View><T as="bold">Nothing listed yet tonight</T><T as="small">Venues add their events through the night, so check back later.</T></View>}
      <View style={{ gap: 10 }}>
        {listings.map(x => (
          <Pressable key={x.id} accessibilityRole={x.venueId ? 'button' : undefined} disabled={!x.venueId} onPress={() => router.push(`/venue/${x.venueId}`)}
            style={{ borderRadius: 16, padding: 16, gap: 3, backgroundColor: x.promoted ? color.bg : color.card, borderWidth: 1, borderColor: x.promoted ? color.link : color.card }}>
            {x.promoted && <Text style={{ fontFamily: font.mid, fontSize: 12, lineHeight: 16, color: color.link }}>Promoted</Text>}
            <Text style={{ fontFamily: font.sub, fontSize: 19, lineHeight: 24, color: color.text }}>{x.title}</Text>
            <T>{x.venueName}, {x.starts <= now ? `on now until ${clock(x.ends)}` : `${clock(x.starts)} to ${clock(x.ends)}`}</T>
            <T as="small">{KIND[x.kind]}. {x.detail}</T>
          </Pressable>))}
      </View>
    </Page>
  );
}
