// Body measurements over time. Kept in cm by day. Pure, so it can be tested in Node.
export const sites = { waist: 'Waist', chest: 'Chest', hips: 'Hips', arm: 'Upper arm', thigh: 'Thigh', calf: 'Calf', neck: 'Neck' } as const;
export type Site = keyof typeof sites;
export type Measures = Record<string, Partial<Record<Site, number>>>;

const INCH = 2.54;
/** Readings outside this are a slip of the finger. */
export const [SMALLEST, LARGEST] = [10, 250];

export function lengthIn(units: 'Metric' | 'Imperial') {
  const metric = units === 'Metric';
  const unit = metric ? 'cm' : 'in';
  const of = (cm: number) => Math.round((metric ? cm : cm / INCH) * 10) / 10;
  return { unit, of, cm: (shown: number) => (metric ? shown : shown * INCH), show: (cm: number) => `${of(cm)} ${unit}` };
}

export const historyOf = (all: Measures, site: Site) =>
  Object.keys(all).sort().flatMap((day) => (all[day][site] === undefined ? [] : [{ day, cm: all[day][site] }]));

/** The newest reading of each place, and how far it is from the first one. */
export const latest = (all: Measures) =>
  (Object.keys(sites) as Site[]).flatMap((site) => {
    const list = historyOf(all, site);
    const last = list.at(-1);
    return last ? [{ site, ...last, change: list.length > 1 ? last.cm - list[0].cm : null }] : [];
  });
