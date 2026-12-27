import { type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Promo } from '@/backend';
import { TYPES, type Venue } from '@/data/venues';
import { useStore } from '@/store';
import { color, font } from '@/theme';
import { Icon } from './icons';

const looks = {
  h1: { fontFamily: font.head, fontSize: 30, lineHeight: 34, color: color.text, letterSpacing: -0.3 }, h2: { fontFamily: font.sub, fontSize: 20, lineHeight: 25, color: color.text },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.soft }, small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.dim }, tiny: { fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.faint },
  bold: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, color: color.text },
} satisfies Record<string, TextStyle>;
export function T({ as = 'body', style, children, ...rest }: { as?: keyof typeof looks; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; accessibilityLiveRegion?: 'polite' }) {
  return <Text {...rest} accessibilityRole={as === 'h1' || as === 'h2' ? 'header' : undefined} style={[looks[as], style]}>{children}</Text>;
}
export function Button({ label, onPress, kind = 'main', style, disabled, small }: { label: string; onPress(): void; kind?: 'main' | 'line' | 'soft'; style?: StyleProp<ViewStyle>; disabled?: boolean; small?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, small && s.small, kind === 'main' ? { backgroundColor: color.action } : kind === 'soft' ? { backgroundColor: color.card } : { borderWidth: 1, borderColor: color.edge }, (pressed || disabled) && { opacity: 0.6 }, style]}>
      <Text style={{ fontFamily: font.bold, fontSize: small ? 15 : 16, color: kind === 'main' ? color.onAction : color.text }}>{label}</Text>
    </Pressable>
  );
}
export function IconButton({ name, label, onPress, style }: { name: Parameters<typeof Icon>[0]['name']; label: string; onPress(): void; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.icon, pressed && { opacity: 0.6 }, style]}><Icon name={name} color={color.text} size={21} /></Pressable>;
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export function Page({ children, back }: { children: ReactNode; back?: () => void }) {
  const inset = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={{ paddingTop: inset.top + (back ? 8 : 20), paddingHorizontal: 20, paddingBottom: 28, gap: 18 }} keyboardShouldPersistTaps="handled">
      {back && <Pressable accessibilityRole="button" onPress={back} style={s.back}><Icon name="back" color={color.link} size={20} /><Text style={{ fontFamily: font.bold, fontSize: 16, color: color.link }}>Back</Text></Pressable>}
      {children}
    </ScrollView>
  );
}
export function TypeChips() {
  const { types, toggleType } = useStore();
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} aria-pressed={on} onPress={press} style={[s.chip, on && { backgroundColor: color.text, borderColor: color.text }]}>
      <Text style={{ fontFamily: font.mid, fontSize: 15, color: on ? color.bg : '#C3CFD5' }}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
      {chip('All', !types.length, () => toggleType(null))}
      {TYPES.map(t => chip(t.label, types.includes(t.id), () => toggleType(t.id)))}
    </ScrollView>
  );
}
export function LocationOff() {
  return (
    <Card>
      <T as="h2">Live crowds are off</T>
      <T>Turn on location in your phone's settings to see which venues are busy.</T>
      <Button small label="Open phone settings" onPress={openSettings} />
    </Card>
  );
}
export const openSettings = () => { if (Platform.OS !== 'web') Linking.openSettings(); };
export function directions(to: Venue | { lat: number; lng: number }) {
  const q = 'name' in to ? `${to.name} ${to.address ?? to.area}` : `${to.lat},${to.lng}`;
  Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q));
}
export function PromoCard({ promo, onPress, onClose, compact }: { compact?: boolean; promo: Promo; onPress?: () => void; onClose?: () => void }) {
  return (
    <View style={[s.promo, compact && { paddingVertical: 2 }]}>
      <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ fontFamily: font.mid, fontSize: 12, lineHeight: 16, color: color.link }}>Promoted</Text>
        <Text style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21, color: color.text }}>{promo.title}</Text>
        {!compact && <T as="small">{promo.line}</T>}
      </Pressable>
      {onClose && <IconButton name="close" label="Hide this ad" onPress={onClose} style={{ backgroundColor: 'transparent', marginRight: -8 }} />}
    </View>
  );
}
export function Toggle({ on, label, onPress }: { on: boolean; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={{ minHeight: 44, minWidth: 52, justifyContent: 'center' }}>
      <View style={{ width: 52, height: 30, borderRadius: 15, padding: 3, alignItems: on ? 'flex-end' : 'flex-start', backgroundColor: on ? color.action : color.edge }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' }} /></View>
    </Pressable>
  );
}
export const FRIEND_COLORS = ['#8FD3FF', '#C9B6FF', '#B9E8B0', '#FFD6E8', '#FFE0A3'];
export const friendColor = (id: string) => FRIEND_COLORS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % FRIEND_COLORS.length];
export const Badge = ({ id, name, size = 40 }: { id: string; name: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: friendColor(id), alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, fontSize: size * 0.42, color: color.bg }}>{[...name][0]?.toUpperCase()}</Text></View>
);

const s = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' }, small: { minHeight: 44, borderRadius: 12 },
  icon: { width: 44, height: 44, borderRadius: 12,  backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: color.card, borderRadius: 18, padding: 16, gap: 10 }, back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginLeft: -6, marginBottom: -12, alignSelf: 'flex-start' },
  chip: { height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: color.edge, backgroundColor: color.bg, justifyContent: 'center' },
  promo: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, borderColor: color.link, backgroundColor: color.bg, paddingHorizontal: 14, paddingVertical: 8 },
});
