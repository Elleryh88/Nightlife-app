import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from 'react';
import { PAGE } from './page.generated';
import { startPage, type MapHandle, type MapProps } from './types';

export function LiveMap({ ref, start, onMessage }: MapProps & { ref?: Ref<MapHandle> }) {
  const frame = useRef<HTMLIFrameElement>(null), cb = useRef(onMessage);
  cb.current = onMessage;
  const html = useMemo(() => startPage(PAGE, start), []); // eslint-disable-line react-hooks/exhaustive-deps
  useImperativeHandle(ref, () => ({ send: m => frame.current?.contentWindow?.postMessage(JSON.stringify(m), '*') }), []);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow) cb.current(JSON.parse(e.data)); };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, []);
  return <iframe ref={frame} title="Map" srcDoc={html} style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />;
}
