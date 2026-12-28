import { useNow } from './hooks';
import { useStore, type State } from './store';
import { dayKey } from './training';
import { standings, type Standings } from './trophies';

let last: { from: unknown[]; all: Standings } | null = null;
/** Where they stand with every trophy. Whoever asks gets the same answer until something changes, so many places can ask. */
export function trophiesOf({ sessions, steps, food, profile }: Pick<State, 'sessions' | 'steps' | 'food' | 'profile'>, now = Date.now()): Standings {
  const { gymDays: days, streaks: kept, units } = profile;
  const from = [sessions, steps, food, days, kept, units, dayKey(now)];
  if (!last || from.some((x, i) => x !== last?.from[i])) last = { from, all: standings({ sessions, steps, food, days, kept, units }, new Date(now)) };
  return last.all;
}

export function useTrophies(): Standings {
  const now = useNow(60_000);
  const [sessions, steps, food, profile] = [useStore((s) => s.sessions), useStore((s) => s.steps), useStore((s) => s.food), useStore((s) => s.profile)];
  return trophiesOf({ sessions, steps, food, profile }, now);
}
