import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { backend, type Level } from '@/backend';
import { useStore } from '@/store';
import { color, font, LEVELS } from '@/theme';
import { Card, T } from './kit';

const CHOICES: Level[] = [1, 2, 3, 4];
/** One tap says how busy a venue is. Tapping again changes the answer. */
export function HowBusy({ venueId }: { venueId: string }) {
  const { mine, canReport, report, levels } = useStore(), [sending, setSending] = useState<Level | null>(null), [failed, setFailed] = useState(false);
  const picked = sending ?? mine.get(venueId), shown = levels.get(venueId)?.level;
  if (!canReport(venueId)) return <Card><T as="bold">Are you here?</T><T as="small">Once you're at the venue, you can tell everyone how busy it is.</T></Card>;
  const tap = async (l: Level) => { setSending(l); setFailed(false); setFailed(!(await report(venueId, l))); setSending(null); };
  const note = failed ? "Couldn't send that. Check your internet connection and tap again."
    : !picked ? 'Tap one. Nobody sees it was you.'
    : picked === 4 && shown !== 4 ? 'Thanks. Packed only shows once at least two people say so.'
    : picked !== shown ? "Thanks. We've combined it with what other people here say."
    : 'Thanks. Tap again if it changes.';
  return (
    <Card>
      <T as="h2">How busy is it?</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CHOICES.map(l => {
          const on = picked === l;
          return (
            <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !!sending }} aria-pressed={on} disabled={!!sending} onPress={() => tap(l)}
              style={({ pressed }) => ({ flexGrow: 1, flexBasis: '45%', minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: on ? LEVELS[l].color : color.edge, backgroundColor: on ? LEVELS[l].color : 'transparent', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed ? 0.6 : 1 })}>
              {!on && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: LEVELS[l].dot }} />}
              <Text style={{ fontFamily: font.bold, fontSize: 16, color: on ? color.bg : color.text }}>{LEVELS[l].name}</Text>
            </Pressable>);
        })}
      </View>
      <T as="small" accessibilityLiveRegion="polite">{note}</T>
      {backend.mode === 'demo' && <T as="tiny">In this test version you can report from anywhere. The real one only accepts it from the venue.</T>}
    </Card>
  );
}
