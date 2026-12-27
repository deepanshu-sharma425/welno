// What the home screen widget shows. Pure, so it can be tested in Node.
import { programs } from '../data/programs.ts';
import { total, type FoodEntry, type Macros } from './nutrition.ts';
import { progressOf, type ActiveProgram } from './programs.ts';
import { dayKey, freshest, gymWeek, recovery, type Muscle, type Session } from './training.ts';

export type WidgetData = {
  loggedIn: boolean;
  /** The day this was worked out on, and that week's Monday. Later than that, the widget starts a fresh day or week by itself. */
  day: string; monday: string;
  streak: number; target: number; trained: boolean[];
  goal: number; eaten: number;
  next: string;
  accent: string;
};
type Known = {
  account: unknown; sessions: Session[]; food: Record<string, FoodEntry[]>; foodGoals: Macros; program: ActiveProgram | null; profile: { gymDays: number };
};
type Plan = { title: string; muscles: Muscle[] };

export const emptyWidget: WidgetData = { loggedIn: false, day: '', monday: '', streak: 0, target: 0, trained: [], goal: 0, eaten: 0, next: '', accent: '' };

export function widgetData({ account, sessions, food, foodGoals, program, profile }: Known, routines: Plan[], accent: string, now: Date): WidgetData {
  if (!account) return emptyWidget;
  const { weeks, days, today } = gymWeek(sessions, profile.gymDays, now);
  const day = dayKey(now.getTime());
  const plan = programs.find((p) => p.id === program?.id);
  const next = plan && program ? progressOf(plan, program, sessions).next : null;
  return {
    loggedIn: true, day, monday: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - today).getTime()),
    streak: weeks, target: profile.gymDays, trained: days,
    goal: Math.round(foodGoals.kcal), eaten: Math.round(total(food[day] ?? []).kcal),
    next: plan && next ? plan.days[next.day].title : freshest(routines, (r) => r.muscles, recovery(sessions, now.getTime())).pick.title,
    accent,
  };
}
