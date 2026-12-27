import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Share, TextInput, View } from 'react-native';
import { backend, type AddResult } from '@/backend';
import { color, font } from '@/theme';
import { Button, Card, Page, T } from '@/ui/kit';
import { Qr } from '@/ui/qr';

const LINK = 'tonight://add-friend?code=';
export default function AddFriend() {
  const router = useRouter(), params = useLocalSearchParams<{ code?: string }>();
  const [mine, setMine] = useState<string | null>(null), [scanning, setScanning] = useState(false), [typed, setTyped] = useState(params.code ?? ''), [result, setResult] = useState<AddResult | null>(null);
  const [camera, askCamera] = useCameraPermissions(), used = useRef(false);
  const fresh = useCallback(() => { setMine(null); backend.newCode().then(setMine).catch(() => setResult({ ok: false, reason: "Couldn't make a code. Check your internet connection and try again." })); }, []);
  useEffect(fresh, [fresh]);
  const add = async (code: string) => {
    setScanning(false);
    try { setResult(await backend.addByCode(code)); } catch { setResult({ ok: false, reason: "Couldn't send the request. Check your internet connection and try again." }); }
  };
  const back = () => (router.canGoBack() ? router.back() : router.replace('/friends'));
  if (result?.ok) return <Page back={back}><T as="h1">Request sent</T><T>{result.name} has to accept before either of you can see the other.</T><Button label="Done" onPress={back} /></Page>;
  return (
    <Page back={back}>
      <T as="h1">Add friends</T>
      {result && !result.ok && <Card><T accessibilityLiveRegion="polite">{result.reason}</T></Card>}
      {scanning ? (
        <><View style={{ height: 340, borderRadius: 18, overflow: 'hidden', backgroundColor: '#0B1319' }}>
          {camera?.granted ? <CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => { if (used.current || !data.startsWith(LINK)) return; used.current = true; add(data.slice(LINK.length)); }} />
            : <View style={{ padding: 20, gap: 12 }}><T>Allow the camera in your phone's settings to scan a code, or type it in instead.</T></View>}
        </View><Button kind="line" label="Show my code" onPress={() => setScanning(false)} /></>
      ) : (
        <>
          <Card style={{ alignItems: 'center' }}>
            {mine ? <><Qr value={LINK + mine} /><T as="h2" style={{ letterSpacing: 2 }}>{mine}</T></> : <View style={{ height: 226, justifyContent: 'center' }}><T as="small">Making your code</T></View>}
            <T as="small" style={{ textAlign: 'center' }}>It works once, for 10 minutes. A new one is made each time you open this screen.</T>
          </Card>
          <Button label="Scan a friend's code" onPress={async () => { used.current = false; setResult(null); if (!camera?.granted) await askCamera(); setScanning(true); }} />
          <Button kind="line" label="Send my code" disabled={!mine} onPress={() => { Share.share({ message: `Add me on Tonight. My code is ${mine}. It works once, for the next 10 minutes.` }).catch(() => {}); }} />
          <View style={{ gap: 8 }}>
            <T as="bold">Got a code from a friend?</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput value={typed} onChangeText={setTyped} accessibilityLabel="Friend's code" autoCapitalize="characters" autoCorrect={false} maxLength={12} onSubmitEditing={() => add(typed)} style={{ flex: 1, minWidth: 0, height: 52, borderRadius: 14, borderWidth: 1, borderColor: color.edge, paddingHorizontal: 16, color: color.text, fontFamily: font.mid, fontSize: 17, letterSpacing: 1 }} />
              <Button label="Add" onPress={() => add(typed)} />
            </View>
          </View>
          <T as="small">Adding someone doesn't share your location. You both agree first, then you choose when to go live.</T>
        </>)}
    </Page>
  );
}
