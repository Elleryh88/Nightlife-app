import { demoBackend } from './demo';
import { liveBackend } from './live';
import type { Backend } from './types';

/** The one place that decides where data comes from. EXPO_PUBLIC_DEMO=1 builds the version with made-up crowds and friends. */
export const backend: Backend = process.env.EXPO_PUBLIC_DEMO === '1' ? demoBackend() : liveBackend('https://iivoqqyoenktcodblirg.supabase.co', 'sb_publishable_lmwCSQg3n6qCyIU4y7sJwg_NPap203T');
export * from './types';
