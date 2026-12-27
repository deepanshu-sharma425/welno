import { useMemo } from 'react';
import { Platform } from 'react-native';
import { pullSteps, syncSoon } from './api';
import { health, source } from './health';
import { get, saveSteps, useStore } from './store';
import { dayKey, lastDays } from './training';

/** Health Connect hands out the last 30 days. */
const DAYS = 30;
/** A watch may bring in its steps days later, so these are read again every time. */
const RECENT = 7;
/** The account whose older days have been looked up since the app opened. */
let filled = '';

const steps = source(['Steps'], {}, async () => {
  const { account, steps: known } = get();
  if (!account) return {};
  const now = new Date();
  const wanted = lastDays(DAYS, now).filter((d, i) => i >= DAYS - RECENT || (filled !== account.id && !known[dayKey(d)]));
  // Totals come from Health Connect, which removes duplicates when several apps count the same steps.
  const entries = await Promise.all(wanted.map(async (start) => {
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    const total = await health().aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: (end < now ? end : now).toISOString() },
    });
    return [dayKey(start), Math.round(total.COUNT_TOTAL ?? 0)] as const;
  }));
  // Someone else may have logged in while it was reading.
  if (get().account?.id !== account.id) return {};
  filled = account.id;
  if (saveSteps(Object.fromEntries(entries))) syncSoon();
  return {};
});

// Named as a hook, or the React compiler would skip it when a screen draws again.
const { use: useStatus, refresh, connect } = steps;
export const connectSteps = connect;
const web = Platform.OS === 'web';
const PAUSE = 10 * 60_000;
let pulled = { by: '', at: 0 };
/** Reads what is new. A browser can't count steps, so it asks the server for the ones the phone counted. */
export async function refreshSteps() {
  if (!web) return refresh();
  const by = get().account?.id ?? '';
  if (!by || (pulled.by === by && Date.now() - pulled.at < PAUSE)) return;
  pulled = { by, at: Date.now() };
  await pullSteps().catch(() => {});
}

/** The state of Health Connect, and every day saved so far. Days counted on a phone also show on the web. */
export function useSteps() {
  const { status } = useStatus();
  const days = useStore((s) => s.steps);
  return useMemo(() => ({ status, days, /** Something to show, even where steps can't be counted. */ known: status === 'connected' || Object.keys(days).length > 0 }), [status, days]);
}
