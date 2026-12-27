import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/ui/icons';
import { color, font } from '@/theme';

const TABS = [['index', 'Map', 'map'], ['busiest', 'Busiest', 'list'], ['whats-on', "What's on", 'star'], ['friends', 'Friends', 'friends'], ['privacy', 'Privacy', 'privacy']] as const;
export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: color.link, tabBarInactiveTintColor: color.faint, tabBarStyle: { backgroundColor: color.bar, borderTopWidth: 0, height: 64 + bottom, paddingTop: 4 }, tabBarLabelStyle: { fontFamily: font.mid, fontSize: 12, lineHeight: 16 }, sceneStyle: { backgroundColor: color.bg } }}>
      {TABS.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color: c }) => <Icon name={icon} color={String(c)} /> }} />)}
    </Tabs>
  );
}
