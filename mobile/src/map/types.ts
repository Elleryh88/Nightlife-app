export type MapStart = { center: [number, number]; zoom: number };
export type MapMessage =
  | { type: 'boot' } | { type: 'ready' } | { type: 'clear' } | { type: 'me' } | { type: 'venue'; id: string } | { type: 'friend'; id: string }
  | { type: 'view'; venues: number; unnamed: number; zoom: number; center: [number, number] } | { type: 'error'; message: string };
export type MapHandle = { send(m: { type: string; [k: string]: unknown }): void };
export type MapProps = { start: MapStart; onMessage(m: MapMessage): void };
export const startPage = (page: string, s: MapStart) => page.replace(/\/\*START\*\/.*?\/\*END\*\//, JSON.stringify(s));
