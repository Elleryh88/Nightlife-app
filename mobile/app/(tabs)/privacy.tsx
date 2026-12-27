import { useState } from 'react';
import { View } from 'react-native';
import { useStore } from '@/store';
import { color } from '@/theme';
import { Button, Card, openSettings, Page, T } from '@/ui/kit';

const RULES = [
  ['Only crowds glow', 'The heat map never shows people, only how busy a venue is.'],
  ['Friends only, when you say so', "People you accept see your exact spot while you're live. Nobody else can."],
  ['Reports stay anonymous', 'When you tap how busy a venue is, nobody sees it was you.'],
  ['20 phones or nothing', 'Phone locations only count toward a level once 20 people are there. We never give exact numbers.'],
  ['Venues only', 'For the heat map we keep which venue you\'re at, never your exact spot. Home and the street are ignored.'],
  ['Gone by morning', 'Everything the heat map collected is deleted at 6 am.'],
  ['Ads never change the map', "Paid spots say Promoted. They can't make a venue look busier."],
];
export default function Privacy() {
  const { located, deleteAccount } = useStore(), [asking, setAsking] = useState(false), [failed, setFailed] = useState(false);
  return (
    <Page>
      <T as="h1">You choose who sees you</T>
      <View>{RULES.map(([a, b]) => <View key={a} style={{ paddingVertical: 12, borderTopWidth: 1, borderColor: color.line }}><T as="bold">{a}</T><T as="small">{b}</T></View>)}</View>
      <Card><View><T as="bold">Location: {located ? 'on' : 'off'}</T><T as="small">Your phone's settings control this.</T></View><Button small kind="line" label="Open phone settings" onPress={openSettings} /></Card>
      <Card>
        <T as="bold">Delete my account</T><T as="small">Removes your name, friends and location straight away. This can't be undone.</T>
        {failed && <T as="small">Couldn't delete it. Check your internet connection and try again.</T>}
        {asking ? <View style={{ flexDirection: 'row', gap: 8 }}><Button small label="Delete" style={{ flex: 1 }} onPress={() => deleteAccount().catch(() => setFailed(true))} /><Button small kind="line" label="Cancel" style={{ flex: 1 }} onPress={() => setAsking(false)} /></View> : <Button small kind="line" label="Delete my account" onPress={() => setAsking(true)} />}
      </Card>
    </Page>
  );
}
