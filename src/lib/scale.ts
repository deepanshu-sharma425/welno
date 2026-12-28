import type { Profile } from './store';

type Units = Profile['units'];

export const LB = 2.20462;
const inUnits = (units: Units, kg: number) => (units === 'Metric' ? kg : kg * LB);
const inKg = (units: Units, n: number) => (units === 'Metric' ? n : n / LB);
/** As exact as scales get. */
const digits = (units: Units) => (units === 'Metric' ? 2 : 1);
/** A typed number, with a point or a comma. Null when it isn't one. */
function readNumber(text: string, decimals: number) {
  const typed = text.trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(typed) ? Number(Number(typed).toFixed(decimals)) : null;
}

/** A person's own weight as they entered it, without the unit. */
export const bodyNumber = (units: Units, kg: number) => String(Number(inUnits(units, kg).toFixed(digits(units))));

/** The dial for a person's weight, with a mark for every tenth of a kg or lb. `from` is the lightest weight offered, in kg. */
export function bodyScale(units: Units, from = 30) {
  const metric = units === 'Metric';
  const low = metric ? Math.ceil(from) : from <= 30 ? 70 : Math.ceil(from * LB);
  const high = metric ? 250 : 550;
  const count = (high - low) * 10 + 1;
  /** The number at a mark. */
  const at = (mark: number) => (low * 10 + mark) / 10;
  return {
    low, high, count, at,
    kgAt: (mark: number) => inKg(units, at(mark)),
    /** The mark nearest to a weight. */
    mark: (kg: number) => Math.min(Math.max(Math.round((inUnits(units, kg) - low) * 10), 0), count - 1),
    /** What was typed, in kg. Null when it isn't a weight on this scale. */
    read: (text: string) => {
      const n = readNumber(text, digits(units));
      return n !== null && n >= low && n <= high ? inKg(units, n) : null;
    },
  };
}

/** The heaviest lift that can be typed, in the person's own units. */
export const heaviest = (units: Units) => (units === 'Metric' ? 1000 : 2200);
/** What was typed for a lift, in kg. 0 is for exercises without weights. Null when it can't be used. */
export function readLift(units: Units, text: string) {
  const n = readNumber(text, 2);
  return n !== null && n <= heaviest(units) ? inKg(units, n) : null;
}
/** A lift as it was entered, without the unit, so 12.25 stays 12.25. One that was entered in the other unit is rounded: 45 lb is 20.4 kg, and 20 kg is 44 lb. */
export function liftNumber(units: Units, kg: number) {
  const n = inUnits(units, kg);
  const exact = Number(n.toFixed(2));
  // Any less than this is only what turning pounds into kilos and back leaves behind.
  return Math.abs(n - exact) < 5e-5 ? exact : Number(n.toFixed(units === 'Metric' ? 1 : 0));
}
/**
 * The next weight up or down, in kg. Mostly in steps of 2.5 kg or 5 lb, but someone who typed 12 kg has dumbbells that go up in twos,
 * and after 7 kg comes 8.
 */
export function nextLift(units: Units, kg: number, dir: 1 | -1) {
  const n = liftNumber(units, kg);
  const by = units === 'Imperial' ? 5 : n % 1 || n % 2.5 === 0 ? 2.5 : n % 2 ? 1 : 2;
  const steps = dir > 0 ? Math.floor(n / by) + 1 : Math.ceil(n / by) - 1;
  return inKg(units, Math.max(0, steps * by));
}
