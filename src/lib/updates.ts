import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { saveNow } from './store';

/** A phone can keep the app open in the background for days, so coming back after this long counts as a new start. */
const AWAY = 30 * 60_000;

/** Starts the version that was downloaded last. This takes under a second. */
const change = (background: string) => {
  saveNow();
  return Updates.reloadAsync({ reloadScreenOptions: { backgroundColor: background, spinner: { enabled: false }, fade: true } });
};

/** Whether there's a newer version of the app, and how far the download of it is. */
export function useUpdate() {
  const { isUpdateAvailable, isUpdatePending, isDownloading, downloadProgress } = Updates.useUpdates();
  return {
    /** This app can be updated by itself, without an app store. */
    able: Updates.isEnabled,
    waiting: isUpdateAvailable || isUpdatePending,
    /** It's on the phone already. Then it also starts by itself the next time the app is opened. */
    here: isUpdatePending,
    /** From 0 to 1 while it's on its way. */
    progress: isDownloading ? (downloadProgress ?? 0) : null,
    /** When the version in use was made. */
    made: Updates.createdAt,
  };
}

/** The app looks for a new version when it starts. This also looks when someone comes back after a while. */
export function useLookout() {
  useEffect(() => {
    if (!Updates.isEnabled) return;
    let left = 0;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') left = Date.now();
      if (next !== 'active' || !left) return;
      const long = Date.now() - left > AWAY;
      left = 0;
      if (long) void lookForUpdate().catch(() => {});
    });
    return () => sub.remove();
  }, []);
}

/** Looks for a new version, without downloading it. */
export async function lookForUpdate(): Promise<boolean> {
  const { isAvailable, isRollBackToEmbedded } = await Updates.checkForUpdateAsync();
  return isAvailable || isRollBackToEmbedded;
}

/** Changes to the new version. It's downloaded first when it isn't `here` yet. */
export async function update(background: string, here: boolean) {
  if (!here) await Updates.fetchUpdateAsync();
  await change(background);
}

/** Looks for a newer version and changes to it, for when something in this one is broken. */
export async function repair(background: string) {
  if (!Updates.isEnabled) return;
  const { isNew, isRollBackToEmbedded } = await Updates.fetchUpdateAsync();
  if (isNew || isRollBackToEmbedded) await change(background);
}
