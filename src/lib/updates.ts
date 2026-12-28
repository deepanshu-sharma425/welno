import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { get } from './store';

/** Away this long, nobody is coming back to something half typed. */
const AWAY = 30 * 60_000;
/** When the app was last put away. */
let left = 0;

/** Starts the version that was downloaded last. This takes under a second. */
const change = (background: string) => Updates.reloadAsync({ reloadScreenOptions: { backgroundColor: background, spinner: { enabled: false }, fade: true } });

/**
 * The app fetches a new version when it starts, and shows it at the next start. A phone can keep it open in the background
 * for days, though, so coming back after a while counts as a start too.
 */
export function useNewVersion(background: string) {
  const { isUpdatePending } = Updates.useUpdates();
  useEffect(() => {
    if (!Updates.isEnabled) return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') left = Date.now();
      if (next !== 'active' || !left) return;
      const long = Date.now() - left > AWAY;
      left = 0;
      if (!long) return;
      // Never in the middle of a workout.
      void (isUpdatePending && !get().active ? change(background) : Updates.fetchUpdateAsync()).catch(() => {});
    });
    return () => sub.remove();
  }, [isUpdatePending, background]);
}

/** Looks for a newer version and changes to it, for when something in this one is broken. */
export async function repair(background: string) {
  if (!Updates.isEnabled) return;
  const { isNew, isRollBackToEmbedded } = await Updates.fetchUpdateAsync();
  if (isNew || isRollBackToEmbedded) await change(background);
}
