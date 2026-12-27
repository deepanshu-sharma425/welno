// Everything someone has logged, as tables that open in Excel or Google Sheets. Pure, so it can be tested in Node.
import { sites, type Measures, type Site } from './body.ts';
import { entryMacros, type FoodEntry } from './nutrition.ts';
import { dayKey, type Session } from './training.ts';

type Cell = string | number | null | undefined;
const cell = (value: Cell) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(Math.round(value * 100) / 100);
  // A spreadsheet runs text that starts like this as a formula.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
/** The mark at the start tells Excel that the text is UTF-8. */
const table = (head: string[], rows: Cell[][]) => `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

export const workoutsCsv = (sessions: Session[]) => table(
  ['Date', 'Workout', 'Exercise', 'Set', 'Drop', 'Reps', 'Weight (kg)', 'Seconds', 'Distance (km)', 'Incline (%)', 'Reps left', 'Effort (1-10)', 'Active kcal', 'Note'],
  [...sessions].sort((a, b) => a.startedAt - b.startedAt).flatMap((s) => s.exercises.flatMap((e) => e.sets.flatMap((x, i) => x.parts.map((p, j) => [
    dayKey(s.startedAt), s.title, e.name, i + 1, j || null, p.seconds ? null : p.reps, p.kg || null, p.seconds || null, p.km, p.incline,
    j ? null : x.rir, s.effort, s.kcal, s.note,
  ])))),
);

export const foodCsv = (food: Record<string, FoodEntry[]>) => table(
  ['Date', 'Meal', 'Food', 'Grams', 'kcal', 'Protein (g)', 'Carbs (g)', 'Fat (g)'],
  Object.keys(food).sort().flatMap((day) => food[day].map((e) => {
    const m = entryMacros(e);
    return [day, e.meal, e.food.name, e.portion.grams * e.count, m.kcal, m.protein, m.carbs, m.fat];
  })),
);

export const stepsCsv = (steps: Record<string, number>) => table(['Date', 'Steps'], Object.keys(steps).sort().map((day) => [day, steps[day]]));

export function bodyCsv(weights: Record<string, number>, measures: Measures) {
  const places = Object.keys(sites) as Site[];
  const days = [...new Set([...Object.keys(weights), ...Object.keys(measures)])].sort();
  return table(['Date', 'Weight (kg)', ...places.map((p) => `${sites[p]} (cm)`)], days.map((d) => [d, weights[d], ...places.map((p) => measures[d]?.[p])]));
}
