import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import type { Backend } from './types';

// The key is meant to be public. What a phone may do is decided in the database, in supabase/migrations.
export function liveBackend(url: string, key: string): Backend {
  const db = createClient(url, key, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } });
  const signedIn = async () => !!(await db.auth.getSession()).data.session;
  async function call<T = void>(name: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await db.rpc(name, args);
    if (error) throw error;
    return data as T;
  }
  return {
    mode: 'live',
    me: async () => ((await signedIn()) ? call<string | null>('me') : null),
    async signUp(name) {
      if (!(await signedIn())) { const { error } = await db.auth.signInAnonymously(); if (error) throw error; }
      await call('sign_up', { name });
    },
    async deleteAccount() { await call('delete_account'); await db.auth.signOut({ scope: 'local' }); },
    reportAnywhere: async () => (await call<{ reportAnywhere: boolean }>('rules')).reportAnywhere,
    levels: () => call('levels'),
    promos: () => call('promos'),
    listings: () => call('listings'),
    countMe: (lat, lng, accuracy) => call('count_me', { lat, lng, accuracy }),
    report: (venue, level, spot) => call('report', { venue, level, lat: spot?.lat ?? null, lng: spot?.lng ?? null, accuracy: spot?.accuracy ?? null }),
    circle: () => call('circle'),
    myLive: () => call('my_live'),
    goLive: (span, until) => call('go_live', { span, until: until === null ? null : new Date(until).toISOString() }),
    stopLive: () => call('stop_live'),
    sharePosition: (lat, lng) => call('share_position', { lat, lng }),
    setHidden: (friend, hide) => call('set_hidden', { friend, hide }),
    respond: (person, accept) => call('respond', { person, accept }),
    block: person => call('block', { person }),
    unblock: person => call('unblock', { person }),
    newCode: () => call('new_code'),
    addByCode: code => call('add_by_code', { code }),
  };
}
