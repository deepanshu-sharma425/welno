// What the coach is told about a person when they ask it something. No name or email, and nothing from the phone's health data.
// Pure, so it can be tested in Node.
import { programs } from '../data/programs.ts';
import { ageOf, isMinor, type Sex } from './calories.ts';
import { weeklyAverages, type WeightTarget } from './insights.ts';
import { bmi, total, type FoodEntry, type Macros } from './nutrition.ts';
import { isLightWeek, progressOf, type ActiveProgram } from './programs.ts';
import { workoutMinutes, dayKey, gymWeek, muscleNames, muscleStatus, personalBests, type Goal, type Muscle, type Session, type SetEntry } from './training.ts';

export type Known = {
  sessions: Session[]; food: Record<string, FoodEntry[]>; foodGoals: Macros; program: ActiveProgram | null;
  profile: {
    kg: number; cm: number; born: number | null; sex: Sex | null; weights: Record<string, number>; target: WeightTarget | null;
    goal: Goal; gymDays: number; gear: string[]; minutes: number;
  };
};
/** How weights are written, in the person's own units. */
type Words = { show: (kg: number) => string; /** The same for a lift, as exactly as it was entered. */ lift: (kg: number) => string };

const DAY = 86_400_000;
const setText = (s: SetEntry, w: Words) => {
  const [p] = s.parts;
  const left = s.rir === undefined ? '' : ` with ${s.rir} left`;
  return `${p.seconds ? `${p.seconds} sec` : p.kg ? `${p.reps} x ${w.lift(p.kg)}` : `${p.reps} reps`}${left}`;
};
const rounded = (m: Macros) => ({ kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) });

export function factsFor({ sessions, food, foodGoals, program, profile }: Known, words: Words, at: number) {
  const { kg, cm, born, weights, target } = profile;
  const status = muscleStatus(sessions, at);
  const plan = programs.find((p) => p.id === program?.id);
  const next = plan && program ? progressOf(plan, program, sessions).next : null;
  const averages = weeklyAverages(weights, at, 8);
  const week = gymWeek(sessions, profile.gymDays, new Date(at));
  const ago = (t: number) => Math.round((new Date(dayKey(at)).getTime() - new Date(dayKey(t)).getTime()) / DAY);
  const days = [0, 1, 2, 3, 4, 5, 6].map((back) => dayKey(at - back * DAY)).filter((d) => food[d]?.length);
  const eaten = days.map((d) => ({ daysAgo: ago(new Date(`${d}T12:00`).getTime()), ...rounded(total(food[d])) }));
  const full = eaten.filter((d) => d.daysAgo > 0);
  const average = (key: 'kcal' | 'protein') => Math.round(full.reduce((n, d) => n + d[key], 0) / full.length);
  return {
    today: new Date(at).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' }),
    person: {
      age: ageOf(born), under18: isMinor(born), sex: profile.sex, heightCm: cm, weight: words.show(kg), weightRange: { Below: 'below healthy', Usual: 'healthy', Above: 'above healthy', 'Well above': 'well above healthy' }[bmi(kg, cm).band],
      targetWeight: target ? words.show(target.kg) : null, weeklyAverageWeights: averages.map((a) => words.show(a.kg)),
    },
    training: { goal: profile.goal, plannedDaysAWeek: profile.gymDays, daysTrainedThisWeek: week.done, weeksInARow: week.weeks, equipment: profile.gear, minutesAWorkout: profile.minutes },
    programme: plan && program ? { name: plan.title, weeks: plan.weeks, nextWorkout: next ? `week ${next.week + 1}, ${plan.days[next.day].title}${isLightWeek(plan, next.week, program.lighter) ? ' (lighter week)' : ''}` : 'finished' } : null,
    calorieGoal: Math.round(foodGoals.kcal), proteinGoalGrams: Math.round(foodGoals.protein),
    averageOnDaysBefore: full.length ? { days: full.length, kcal: average('kcal'), proteinGrams: average('protein') } : 'nothing logged',
    foodLogged: eaten,
    foodToday: (food[dayKey(at)] ?? []).slice(0, 15).map((e) => `${e.food.name}, ${Math.round(e.portion.grams * e.count)} g`),
    stillRecovering: status.filter((s) => s.recovered < 0.9).map((s) => `${muscleNames[s.muscle]}: ${Math.round(s.recovered * 100)}%, about ${Math.ceil(s.hoursLeft)} h left`),
    readyToTrain: status.filter((s) => s.recovered >= 0.9).map((s) => muscleNames[s.muscle]),
    hardSetsLast7Days: Object.fromEntries(status.filter((s) => s.sets).map((s) => [muscleNames[s.muscle as Muscle], s.sets])),
    lastWorkouts: sessions.slice(0, 5).map((s) => ({
      daysAgo: ago(s.startedAt), title: s.title, minutes: workoutMinutes(s.seconds), effortOutOf10: s.effort, ...(s.note && { note: s.note.slice(0, 200) }),
      exercises: s.exercises.filter((e) => e.sets.length).slice(0, 8).map((e) => `${e.name}: ${e.sets.map((x) => setText(x, words)).join(', ')}`),
    })),
    bestLifts: personalBests(sessions).slice(0, 6).map((b) => `${b.name}: ${b.reps} x ${words.lift(b.kg)}`),
  };
}
