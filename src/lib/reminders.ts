// Workout reminders, set on the phone itself for the weeks ahead.
/* eslint-disable import/namespace -- the rule can't see the enums this package exports from its compiled files */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { reminderTimes } from './remind-days';

const CHANNEL = 'workouts';
const PREFIX = 'workout-';

const prepare = async () => {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Workout reminders', importance: Notifications.AndroidImportance.DEFAULT });
};
/** Asks if they may be shown. False when the phone says no. */
export async function allowReminders(): Promise<boolean> {
  await prepare();
  const now = await Notifications.getPermissionsAsync();
  return now.granted || (now.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
}

let queue = Promise.resolve();
/** Replaces every reminder that is still to come. Null takes them all away. */
export function setReminders(remind: { days: number[]; at: number } | null, trainedToday: boolean, next: string | null) {
  // One at a time, so that two quick changes can't both leave theirs.
  queue = queue.then(async () => {
    const waiting = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(PREFIX));
    if (!remind && !waiting.length) return;
    await Promise.all(waiting.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (!remind || !(await Notifications.getPermissionsAsync()).granted) return;
    await prepare();
    const times = reminderTimes(remind, trainedToday, new Date());
    await Promise.all(times.map((date, i) => Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${i}`,
      // Only the first one can know what comes next.
      content: { title: 'Time to train', body: i === 0 && next ? `Next up: ${next}` : 'Open Welno and pick a workout.', sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    })));
  }).catch(() => {});
}
