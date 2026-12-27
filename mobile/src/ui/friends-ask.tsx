import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Span } from '@/lib/time';
import { useStore } from '@/store';
import { color } from '@/theme';
import { Button, T } from './kit';
import { SpanPicker } from './span-picker';

/** Asked once a night, and only when there are friends to share with. */
export function FriendsAsk() {
  const { answerFriends, goLive } = useStore(), inset = useSafeAreaInsets(), [span, setSpan] = useState<Span>('tonight');
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, backgroundColor: color.bg, paddingHorizontal: 20, paddingTop: inset.top + 56, paddingBottom: 20, gap: 18 }}>
      <T as="h1">Let friends see you tonight?</T>
      <T>Friends you've accepted see your exact spot while you're live. They can check you got home safe, too.</T>
      <SpanPicker value={span} onChange={setSpan} />
      <T as="small">Your phone may ask to use your location all the time. Friends need that to see you while your phone is locked.</T>
      <View style={{ marginTop: 'auto', gap: 10 }}>
        <Button label="Go live to friends" onPress={() => { answerFriends(); goLive(span); }} />
        <Button kind="soft" label="Not tonight" onPress={answerFriends} />
      </View>
    </View>
  );
}
