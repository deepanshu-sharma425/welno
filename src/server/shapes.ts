// What people's data has to look like. Shared by /api/sync and the older routes, which versions of the app from before it still use.
type Map = Record<string, unknown>;
export const isMap = (x: unknown): x is Map => typeof x === 'object' && x !== null && !Array.isArray(x);
export const isList = (x: unknown, most: number): x is unknown[] => Array.isArray(x) && x.length <= most;
export const unique = (list: unknown[]) => new Set(list).size === list.length;

/** A day that exists, written as "2026-12-28". */
export const isDate = (x: unknown): x is string =>
  typeof x === 'string' && /^[12]\d{3}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().startsWith(x);

export const isProfile = (x: unknown): x is Map => isMap(x) && typeof x.kg === 'number' && typeof x.gymDays === 'number';
export const isExtras = (x: unknown): x is Map =>
  isMap(x) && isMap(x.exerciseNotes) && isMap(x.measures) && isList(x.ownExercises, 1000) && (x.program === null || isMap(x.program));
export const isSession = (x: unknown): x is Map & { id: string } => isMap(x) && typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 40
  && typeof x.startedAt === 'number' && x.startedAt > 0 && x.startedAt < 4e12 && Array.isArray(x.exercises);

export type Steps = { day: string; steps: number };
export const isSteps = (x: unknown): x is Steps =>
  isMap(x) && isDate(x.day) && Number.isInteger(x.steps) && (x.steps as number) > 0 && (x.steps as number) <= 200_000;
