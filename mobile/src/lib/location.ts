import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { backend } from '@/backend';

export type Spot = { lat: number; lng: number; accuracy: number };
const TASK = 'share-with-friends';
const native = Platform.OS !== 'web';

// Runs even when the phone is locked, but only while the person is live to friends.
// It feeds friends only. The heat map never uses location from here.
if (native) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
    const last = data?.locations?.at(-1);
    if (error || !last) return;
    try {
      const live = await backend.myLive(); // the time limit holds even if the app was closed
      if (!live.on) return await stopSharing();
      await backend.sharePosition(last.coords.latitude, last.coords.longitude);
    } catch { /* offline: friends keep seeing the last known spot and its time */ }
  });
}

export async function locationAllowed(): Promise<boolean> {
  return (await Location.getForegroundPermissionsAsync()).granted;
}
/** Shows the phone's own pop-up. The app calls this once, on first open. */
export async function askForLocation(): Promise<boolean> {
  return (await Location.requestForegroundPermissionsAsync()).granted;
}
export async function whereAmI(): Promise<Spot | null> {
  try {
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy ?? 999 };
  } catch { return null; }
}
/** Returns false if friends will only get updates while the app is open. */
export async function startSharing(): Promise<boolean> {
  if (!native) return false;
  try {
    if (!(await Location.requestBackgroundPermissionsAsync()).granted) return false;
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.Balanced, timeInterval: 60_000, distanceInterval: 25, pausesUpdatesAutomatically: false, showsBackgroundLocationIndicator: true,
      foregroundService: { notificationTitle: "You're live to friends", notificationBody: 'Open the app to stop sharing.', notificationColor: '#FF9B70' },
    });
    return true;
  } catch { return false; }
}
export async function stopSharing(): Promise<void> {
  if (!native) return;
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(TASK);
}
