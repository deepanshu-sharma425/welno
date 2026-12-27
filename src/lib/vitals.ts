import { health, source } from './health';
import { bodyDays, type BodyDay } from './readiness';

/** Health Connect hands out the last 30 days, which is enough to know someone's normal. */
const DAYS = 30;
/** Pages of 1,000 readings. Some watches measure heart rate variability every few minutes. */
const PAGES = 5;

async function all<K extends 'SleepSession' | 'RestingHeartRate' | 'HeartRateVariabilityRmssd'>(kind: K) {
  const startTime = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const read = (pageToken?: string) => health().readRecords(kind, { timeRangeFilter: { operator: 'after', startTime }, ascendingOrder: false, pageToken });
  let page = await read();
  const records = [...page.records];
  for (let n = 1; page.pageToken && n < PAGES; n++) records.push(...(page = await read(page.pageToken)).records);
  return records;
}

/** Sleep and heart readings. They stay on the phone. */
const vitals = source(['SleepSession', 'RestingHeartRate', 'HeartRateVariabilityRmssd'], { days: {} as Record<string, BodyDay> }, async (granted) => {
  const [sleep, resting, hrv] = await Promise.all([
    granted.includes('SleepSession') ? all('SleepSession') : [],
    granted.includes('RestingHeartRate') ? all('RestingHeartRate') : [],
    granted.includes('HeartRateVariabilityRmssd') ? all('HeartRateVariabilityRmssd') : [],
  ]);
  return {
    days: bodyDays(sleep, resting.map((r) => ({ time: r.time, value: r.beatsPerMinute })), hrv.map((r) => ({ time: r.time, value: r.heartRateVariabilityMillis }))),
  };
});

export const { use: useVitals, refresh: refreshVitals, connect: connectVitals } = vitals;
