import { useImperativeHandle, useMemo, useRef, type Ref } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { PAGE } from './page.generated';
import { startPage, type MapHandle, type MapProps } from './types';

export function LiveMap({ ref, start, onMessage }: MapProps & { ref?: Ref<MapHandle> }) {
  const web = useRef<WebView<object>>(null);
  const html = useMemo(() => startPage(PAGE, start), []); // eslint-disable-line react-hooks/exhaustive-deps
  useImperativeHandle(ref, () => ({ send: m => web.current?.postMessage(JSON.stringify(m)) }), []);
  return (
    <WebView<object> ref={web} source={{ html, baseUrl: 'https://map.invalid/' }} originWhitelist={['*']} style={styles.fill} containerStyle={styles.fill} bounces={false} scrollEnabled={false} overScrollMode="never"
      onShouldStartLoadWithRequest={r => r.url.startsWith('https://map.invalid') || r.url.startsWith('about:') || r.url.startsWith('data:')}
      setSupportMultipleWindows={false} allowFileAccess={false} onContentProcessDidTerminate={() => web.current?.reload()} onRenderProcessGone={() => web.current?.reload()}
      onMessage={e => { try { onMessage(JSON.parse(e.nativeEvent.data)); } catch { /* not ours */ } }} />
  );
}
const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: '#1A2834' } });
