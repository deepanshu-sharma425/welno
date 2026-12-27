// Health Connect, where Android keeps steps, sleep and heart data from watches and other apps.
import { isRunningInExpoGo } from 'expo';
import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';

export type Status =
  | 'checking'
  | 'unsupported' // not Android, or running in Expo Go
  | 'install' // Health Connect is missing or out of date
  | 'disconnected'
  | 'blocked' // permission was refused, so Android may not ask again
  | 'connected'
  | 'error';
type Kind = 'Steps' | 'SleepSession' | 'RestingHeartRate' | 'HeartRateVariabilityRmssd';

const supported = Platform.OS === 'android' && !isRunningInExpoGo();
// Loaded only where the native module exists.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const health = () => require('react-native-health-connect') as typeof import('react-native-health-connect');

/** Something read from Health Connect: its state, a quiet refresh, and the one action that moves it forward. */
export function source<T extends object>(kinds: readonly Kind[], empty: T, read: (granted: Kind[]) => Promise<T>) {
  type State = T & { status: Status };
  let state: State = { ...empty, status: supported ? 'checking' : 'unsupported' };
  const initial = state;
  const listeners = new Set<() => void>();
  const update = (next: Partial<State>) => {
    state = { ...state, ...next };
    listeners.forEach((fn) => fn());
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };
  const ready = async () => {
    const hc = health();
    if ((await hc.getSdkStatus()) === hc.SdkAvailabilityStatus.SDK_AVAILABLE && (await hc.initialize())) return true;
    update({ status: 'install' } as Partial<State>);
    return false;
  };
  const allowed = (list: unknown) => kinds.filter((k) => (list as { recordType: string }[]).some((p) => p.recordType === k));
  const load = async (granted: Kind[]) => update({ ...(await read(granted)), status: 'connected' });
  const failed = (error: unknown) => {
    console.warn(`Could not read ${kinds[0]}`, error);
    update({ status: 'error' } as Partial<State>);
  };

  return {
    use: () => useSyncExternalStore(subscribe, () => state, () => initial),
    /** Reads what is already allowed. Never shows a prompt. */
    async refresh() {
      if (!supported) return;
      try {
        if (!(await ready())) return;
        const granted = allowed(await health().getGrantedPermissions());
        if (granted.length) await load(granted);
        else if (state.status !== 'blocked') update({ ...empty, status: 'disconnected' });
      } catch (error) {
        failed(error);
      }
    },
    async connect() {
      if (!supported) return;
      try {
        if (state.status === 'install') return void (await Linking.openURL('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'));
        if (!(await ready())) return;
        if (state.status === 'blocked') return health().openHealthConnectSettings();
        const granted = allowed(await health().requestPermission(kinds.map((recordType) => ({ accessType: 'read' as const, recordType }))));
        if (granted.length) await load(granted);
        else update({ status: 'blocked' } as Partial<State>);
      } catch (error) {
        failed(error);
      }
    },
  };
}
