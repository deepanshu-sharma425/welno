import type { Profile } from './store';

type Units = Profile['units'];

export const LB = 2.20462;
const inUnits = (units: Units, kg: number) => (units === 'Metric' ? kg : kg * LB);
/** As exact as scales get. */
const digits = (units: Units) => (units === 'Metric' ? 2 : 1);

/** A person's own weight as they entered it, without the unit. */
export const bodyNumber = (units: Units, kg: number) => String(Number(inUnits(units, kg).toFixed(digits(units))));

/** The dial for a person's weight, with a mark for every tenth of a kg or lb. `from` is the lightest weight offered, in kg. */
export function bodyScale(units: Units, from = 30) {
  const metric = units === 'Metric';
  const low = metric ? Math.ceil(from) : from <= 30 ? 70 : Math.ceil(from * LB);
  const high = metric ? 250 : 550;
  const count = (high - low) * 10 + 1;
  const toKg = (n: number) => (metric ? n : n / LB);
  /** The number at a mark. */
  const at = (mark: number) => (low * 10 + mark) / 10;
  return {
    low, high, count, at,
    kgAt: (mark: number) => toKg(at(mark)),
    /** The mark nearest to a weight. */
    mark: (kg: number) => Math.min(Math.max(Math.round((inUnits(units, kg) - low) * 10), 0), count - 1),
    /** What was typed, in kg, with a point or a comma. Null when it isn't a weight on this scale. */
    read: (text: string) => {
      const typed = text.trim().replace(',', '.');
      if (!/^\d+\.?\d*$/.test(typed)) return null;
      const n = Number(Number(typed).toFixed(digits(units)));
      return n >= low && n <= high ? toKg(n) : null;
    },
  };
}
