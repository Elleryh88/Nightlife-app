import { BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StoreProvider, useStore } from '@/store';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync();

function Screens() {
  const { ready, welcomed } = useStore();
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
      <Stack.Protected guard={!welcomed}><Stack.Screen name="welcome" /></Stack.Protected>
      <Stack.Protected guard={welcomed}>
        <Stack.Screen name="(tabs)" /><Stack.Screen name="venue/[id]" /><Stack.Screen name="add-friend" />
      </Stack.Protected>
    </Stack>
  );
}
export default function Root() {
  const [loaded, failed] = useFonts({ BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  if (!loaded && !failed) return null;
  return <StoreProvider><StatusBar style="light" /><Screens /></StoreProvider>;
}
