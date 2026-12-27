import { Pressable, Text, View } from 'react-native';
import { SPANS, type Span } from '@/lib/time';
import { color, font } from '@/theme';

export function SpanPicker({ value, onChange }: { value: Span; onChange(s: Span): void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="How long to stay live" style={{ flexDirection: 'row', gap: 6 }}>
      {SPANS.map(p => { const on = p.id === value; return (
        <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(p.id)} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: on ? color.text : color.edge, backgroundColor: on ? color.text : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: on ? color.bg : color.text }}>{p.label}</Text>
        </Pressable>); })}
    </View>
  );
}
