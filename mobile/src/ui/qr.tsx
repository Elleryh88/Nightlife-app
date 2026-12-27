import QRCode from 'qrcode';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export function Qr({ value, size = 190 }: { value: string; size?: number }) {
  const { n, d } = useMemo(() => {
    const m = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules;
    let path = '';
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
    return { n: m.size, d: path };
  }, [value]);
  return <View accessible accessibilityRole="image" accessibilityLabel="Your friend code as a QR code" style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18 }}><Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}><Path d={d} fill="#14212C" /></Svg></View>;
}
