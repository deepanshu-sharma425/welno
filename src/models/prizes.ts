import type { Prize } from '../lib/trophies.ts';
import { goldApple } from './apple.ts';
import { bolt } from './bolt.ts';
import { crown } from './crown.ts';
import { flame } from './flame.ts';
import { kettlebell } from './kettlebell.ts';
import type { Model } from './mesh.ts';
import { mountain } from './mountain.ts';
import { LEVELS } from './stand.ts';
import { star } from './star.ts';
import { stopwatch } from './stopwatch.ts';
import { trophy } from './trophy.ts';

/** The shape of each kind of trophy, with something written on its stand. */
export const shapes: Record<Prize, (text: string) => Model> = {
  streak: flame, workouts: kettlebell, lifted: trophy, records: star, hours: stopwatch, energy: bolt, steps: mountain, food: goldApple, crown,
};
/** Their second colour, where white doesn't suit them. */
const trims: Partial<Record<Prize, string>> = { hours: '#1E2025', food: '#7A5434', crown: '#A3171B' };

/** What's bright on them is in the accent, unless that would look odd. */
const brights: Partial<Record<Prize, string>> = { food: '#46B862' };
/** The levels their metal is in, for the ones that are lower, or start higher up. */
const spans: Partial<Record<Prize, [from: number, to: number]>> = { hours: [0, 13], food: [0, 11], crown: [3, 14] };

const DULL = '#8E9398';
/** Colours for a trophy in a metal that is `full` from 0 to 1. What's bright on it lights up once it's won. */
export function prizePaint(kind: Prize, metal: string, full: number, accent: string): { color: string; glow?: number; fill?: number }[] {
  const [from, to] = spans[kind] ?? [0, LEVELS];
  return [
    ...Array.from({ length: LEVELS }, (_, i) => {
      const share = Math.min(Math.max(full * (to - from) - (i - from), 0), 1);
      return share > 0 && full > 0 ? { color: metal, glow: 0.55 + share * 0.6 } : { color: DULL, glow: 0.5 };
    }),
    { color: '#3E4046' }, { color: full ? metal : DULL }, { color: trims[kind] ?? '#F2F4F6', glow: full < 1 ? 0.6 : 1 },
    full < 1 ? { color: '#6B7076', fill: 0 } : { color: brights[kind] ?? accent, fill: 1 },
  ];
}
