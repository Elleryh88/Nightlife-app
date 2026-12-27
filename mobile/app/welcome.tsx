import { useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { backend } from '@/backend';
import { useStore } from '@/store';
import { color, font } from '@/theme';
import { Button, Page, T } from '@/ui/kit';

export default function Welcome() {
  const { finishWelcome } = useStore();
  const [name, setName] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const go = async () => {
    if (!name.trim()) return setError('Enter a first name so friends can recognise you.');
    setBusy(true); setError('');
    try { await finishWelcome(name.trim()); } catch { setError("Couldn't set you up. Check your internet connection and try again."); setBusy(false); }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page>
        <View style={{ height: 150, marginTop: 24, borderRadius: 90, width: 190, alignSelf: 'center', [Platform.OS === 'web' ? 'backgroundImage' : 'experimental_backgroundImage']: 'radial-gradient(ellipse closest-side at 50% 50%, #A3121B 0%, #E8321F 24%, #FF8A2B 44%, #FFE14A 62%, rgba(70,226,214,0.5) 80%, rgba(70,226,214,0) 100%)' } as object} />
        <T as="h1">See what's busy right now</T>
        <T>Your location shows what's near you and counts you in a venue's crowd while the app is open. Nothing on the heat map shows it's you.</T>
        <View style={{ gap: 6 }}>
          <T as="bold">Your first name</T>
          <TextInput value={name} onChangeText={setName} maxLength={24} autoComplete="given-name" returnKeyType="done" onSubmitEditing={go} accessibilityLabel="Your first name"
            style={{ height: 52, borderRadius: 14, borderWidth: 1, borderColor: error ? '#FF7B6B' : color.edge, paddingHorizontal: 16, color: color.text, fontFamily: font.body, fontSize: 16 }} />
          <T as="small">{error || 'Only friends you accept see this.'}</T>
        </View>
        <Button label={busy ? 'Setting up' : 'Continue'} disabled={busy} onPress={go} />
        {backend.mode === 'demo' && <T as="small">This is a test version. Crowd levels, friends and ads are made up.</T>}
      </Page>
    </KeyboardAvoidingView>
  );
}
