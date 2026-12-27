import { averageKg, previousOf, setCount, volumeKg, type ExerciseLog, type Session } from './training';
import type { Assessment } from '@/ml/coach';
import type { SavedMeal } from './meals';
import type { Food, FoodEntry, Macros } from './nutrition';
import type { SetRow } from './set-log';
import { setLog } from './set-store';
import type { Routine } from '@/data/routines';
import { sessionHeaders } from './auth-client';
import { describeNext, describeSet, duration, weightIn, type Weight } from './format';
import { outcome } from './progression';
import { mergeSteps, type StepDays } from './step-days';
import { countKcal, extrasOf, get, needsCount, resumeFrom, set, unsent, type CoachNote, type Profile } from './store';

/** The server answered, but with a refusal. */
class Refused extends Error {
  constructor(readonly status: number) {
    super(`Refused with ${status}`);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(await sessionHeaders()) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const { account } = get();
  if (response.status === 401 && account) set({ account: { ...account, expired: true } });
  if (!response.ok) throw new Refused(response.status);
  return response.json() as Promise<T>;
}

const BATCH = 20;
const STEP_BATCH = 200;
let syncing: Promise<boolean> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const [SOONEST, LATEST] = [5_000, 300_000];
let retryIn = SOONEST;

/** Backs up anything new. Resolves to false when offline, and then tries again by itself, less and less often. */
export function sync(): Promise<boolean> {
  clearTimeout(timer);
  return (syncing ??= push().then((ok) => {
    const { account } = get();
    if (ok) retryIn = SOONEST;
    if (unsent(get()) && account && !account.expired) {
      // After a success, whatever is left was changed while the last request was on its way.
      timer = setTimeout(() => void sync(), ok ? 1_000 : retryIn);
      if (!ok) retryIn = Math.min(retryIn * 2, LATEST);
    }
    return ok;
  }).finally(() => (syncing = null)));
}
/** The connection came back, so don't wait for the next retry. */
export function syncNow() {
  retryIn = SOONEST;
  void sync();
}
/** For changes that come in bursts, such as sets. */
export function syncSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), 1_500);
}

async function push(): Promise<boolean> {
  const { account } = get();
  if (!account || account.expired) return false;
  try {
    if (get().needsPull) await pull();
    for (let rows = setLog.pending(100); rows.length; rows = setLog.pending(100)) {
      await call('/api/sets', { sets: rows });
      setLog.sent(rows); // A set changed while this was in flight stays unsent.
      set({ setsWaiting: setLog.waiting() });
    }
    if (get().profilePending) {
      const { profile, foodGoals } = get();
      await call('/api/profile', { profile: { ...profile, foodGoals } });
      set({ profilePending: get().profile !== profile || get().foodGoals !== foodGoals });
    }
    if (get().extrasPending) {
      const extras = extrasOf(get());
      await call('/api/extras', { extras });
      const now = extrasOf(get());
      set({ extrasPending: (Object.keys(extras) as (keyof typeof extras)[]).some((k) => now[k] !== extras[k]) });
    }
    while (get().stepsPending.length) {
      const { steps, stepsPending } = get();
      const batch = stepsPending.slice(0, STEP_BATCH);
      await call('/api/steps', { days: batch.map((day) => ({ day, steps: steps[day] })) });
      // A day that went up while this was in flight stays pending.
      set({ stepsPending: get().stepsPending.filter((d) => !batch.includes(d) || get().steps[d] !== steps[d]) });
    }
    while (get().pending.length || get().routinesPending) {
      const { pending, sessions, routines } = get();
      const batch = pending.slice(0, BATCH);
      await call('/api/workouts', { sessions: sessions.filter((s) => batch.includes(s.id)), routines });
      set({
        pending: get().pending.filter((id) => !batch.includes(id)),
        // Still pending if a routine changed while this was in flight.
        routinesPending: get().routines !== routines,
      });
    }
    while (get().foodPending.length || get().customFoodsPending || get().mealsPending) {
      const { food, foodPending, customFoods, savedMeals } = get();
      const batch = foodPending.slice(0, BATCH);
      await call('/api/food', { days: batch.map((day) => ({ day, entries: food[day] ?? [] })), foods: customFoods, meals: savedMeals });
      set({
        // A day edited while this was in flight has a new list, so it stays pending.
        foodPending: get().foodPending.filter((day) => !batch.includes(day) || get().food[day] !== food[day]),
        customFoodsPending: get().customFoods !== customFoods,
        mealsPending: get().savedMeals !== savedMeals,
      });
    }
    return true;
  } catch {
    return false;
  }
}

/** Downloads the account's data and merges it with what is already here. */
export async function pull(): Promise<void> {
  const [remote, eaten, { profile: saved }, unfinished, { extras }, { days: walked }] = await Promise.all([
    call<{ sessions: Session[]; routines: Routine[] }>('/api/workouts'),
    call<Eaten>('/api/food'),
    call<{ profile: (Profile & { foodGoals: Macros }) | null }>('/api/profile'),
    call<{ sets: SetRow[] }>('/api/sets'),
    call<{ extras: Partial<ReturnType<typeof extrasOf>> | null }>('/api/extras'),
    call<Walked>('/api/steps'),
  ]);
  if (saved && !get().profile.ready) {
    const { foodGoals, ...profile } = saved;
    set({ profile: { ...get().profile, ...profile }, foodGoals, profilePending: false });
  }
  mergeExtras(extras ?? {});
  mergeWalked(walked);
  const { sessions, routines } = get();
  const stored = new Set(remote.sessions.map((s) => s.id));
  const have = new Set(sessions.map((s) => s.id));
  const fetched = remote.sessions.filter((s) => !have.has(s.id));
  const old = fetched.filter(needsCount).map((s) => s.id);
  const added = fetched.map((s) => (needsCount(s) ? countKcal(s) : s));
  const haveRoutine = new Set(routines.map((r) => r.id));
  set({
    needsPull: false,
    sessions: [...sessions, ...added].sort((a, b) => b.startedAt - a.startedAt),
    routines: [...routines, ...remote.routines.filter((r) => !haveRoutine.has(r.id))],
    // Whatever was only on this phone now belongs to that backup too.
    pending: [...sessions.filter((s) => !stored.has(s.id)).map((s) => s.id), ...old],
    routinesPending: routines.length > 0,
  });
  mergeFood(eaten);
  // A workout started on another phone, or before the app was reinstalled.
  resumeFrom(unfinished.sets);
}

/** What is on this phone was written by the same person more recently, so it wins. */
function mergeExtras({ exerciseNotes = {}, ownExercises = [], measures = {}, program = null }: Partial<ReturnType<typeof extrasOf>>) {
  const here = extrasOf(get());
  const names = new Set(here.ownExercises.map((e) => e.name));
  const days = new Set([...Object.keys(measures), ...Object.keys(here.measures)]);
  set({
    exerciseNotes: { ...exerciseNotes, ...here.exerciseNotes },
    ownExercises: [...here.ownExercises, ...ownExercises.filter((e) => !names.has(e.name))],
    measures: Object.fromEntries([...days].map((d) => [d, { ...measures[d], ...here.measures[d] }])),
    program: here.program ?? program,
    extrasPending: Object.keys(here.exerciseNotes).length + here.ownExercises.length + Object.keys(here.measures).length > 0 || here.program !== null,
  });
}

type Walked = { days: { day: string; steps: number }[] };
function mergeWalked(list: Walked['days']) {
  const saved: StepDays = Object.fromEntries(list.map((d) => [d.day, d.steps]));
  const { days: steps } = mergeSteps(get().steps, saved);
  set({ steps, stepsPending: Object.keys(steps).filter((d) => steps[d] > (saved[d] ?? 0)) });
}
/** Brings in the steps that the person's phone has saved, for places that can't count any. */
export async function pullSteps(): Promise<void> {
  const { account } = get();
  if (!account || account.expired) return;
  const { days } = await call<Walked>('/api/steps');
  if (get().account?.id === account.id) mergeWalked(days);
}

type Eaten = { days: { day: string; entries: FoodEntry[] }[]; foods: Food[]; /** Null until this account first saves its meals. */ meals: SavedMeal[] | null };
function mergeFood({ days, foods, meals }: Eaten) {
  const { food, customFoods, savedMeals } = get();
  const kept = new Set(meals?.map((m) => m.id));
  const merged = { ...food };
  for (const { day, entries } of days) {
    const have = new Set(entries.map((e) => e.id));
    merged[day] = [...entries, ...(food[day] ?? []).filter((e) => !have.has(e.id))];
  }
  const names = new Set(customFoods.map((f) => f.name));
  set({
    food: merged, customFoods: [...customFoods, ...foods.filter((f) => !names.has(f.name))],
    foodPending: Object.keys(food), customFoodsPending: customFoods.length > 0,
    savedMeals: meals ? [...savedMeals.filter((m) => !kept.has(m.id) && !m.id.startsWith('starter-')), ...meals] : savedMeals,
  });
}

const describe = (exercises: ExerciseLog[], w: Weight) =>
  exercises.slice(0, 20).map((e) => ({
    name: e.name,
    target: e.target.seconds ? `${e.target.sets} sets of ${duration(e.target.seconds)}` : `${e.target.sets} sets of ${e.target.reps} reps`,
    done: e.sets.map((s) => describeSet(s, w)),
  }));
const digest = (s: Session, w: Weight) => ({
  minutes: Math.round(s.seconds / 60), effortOutOf10: s.effort, sets: setCount(s.exercises),
  totalLifted: w.show(volumeKg(s.exercises)), averageWeight: w.show(averageKg(s.exercises)), exercises: describe(s.exercises, w),
});

const inFlight = new Map<string, Promise<void>>();

/** Fetches the written note once per session and keeps it on the phone. */
export function fetchNote(s: Session, a: Assessment): Promise<void> {
  if (get().notes[s.id]) return Promise.resolve();
  const running = inFlight.get(s.id);
  if (running) return running;
  const previous = previousOf(s, get().sessions);
  const w = weightIn(get().profile.units);
  const now = digest(s, w);
  const request = call<CoachNote>('/api/coach', {
      workout: {
        title: s.title, goal: a.goal, category: s.category, plannedMinutes: s.plannedMinutes, ...now,
        // What the app itself concluded. A small language model gets these wrong when it has to work them out.
        exercises: now.exercises.map((e, i) => {
          const log = s.exercises[i];
          const kg = Math.max(0, ...log.sets.map((x) => x.parts[0].kg));
          const same = kg ? `Stay at ${w.show(kg)}` : log.target.kg ? 'Use your usual weight' : 'Same again';
          return { ...e, result: outcome(log), nextTime: `${e.target}. ${describeNext(log, w) ?? same}.` };
        }),
        verdict: a.verdict, score: a.score, mainIssues: a.improvements, previousSession: previous ? digest(previous, w) : null,
      },
  })
    .then((note) => set({ notes: { ...get().notes, [s.id]: note } }))
    .finally(() => inFlight.delete(s.id));
  inFlight.set(s.id, request);
  return request;
}

export type Reply = { text: string; error?: undefined } | { text?: undefined; error: string };
/** Asks the server for some text and turns whatever went wrong into words. `limit` is what to say once today's share is used up. */
async function reply(path: string, body: unknown, limit: string, failed: string): Promise<Reply> {
  try {
    return { text: (await call<{ text: string }>(path, body)).text };
  } catch (error) {
    if (!(error instanceof Refused)) return { error: 'Couldn’t connect. Check your connection and try again.' };
    return { error: error.status === 429 ? limit : error.status === 401 ? 'Log in again to use this.' : failed };
  }
}
/** A photo of a meal as text that can be checked, such as "2 roti + 1 katori dal". */
export const readPhoto = (photo: string) =>
  reply('/api/meal', { photo }, 'That’s all the photos for today. Type your meal instead.', 'Couldn’t read that photo. Try again, or type your meal.');
export const readVoice = (voice: string, type: 'm4a' | 'webm') =>
  reply('/api/meal', { voice, type }, 'That’s all the recordings for today. Type your meal instead.', 'Couldn’t make that out. Try again, or type your meal.');
export const askCoach = (about: unknown, lines: { role: 'user' | 'assistant'; text: string }[]) =>
  reply('/api/chat', { about, lines }, 'That’s all the questions for today. Ask again tomorrow.', 'The coach can’t answer right now. Try again in a minute.');

/** Deletes the account on the server. Returns the reason when it couldn't. */
export async function eraseAccount(password?: string): Promise<'done' | 'password' | 'tries' | 'offline'> {
  try {
    await call('/api/account', { sure: true, password });
    return 'done';
  } catch (error) {
    if (!(error instanceof Refused)) return 'offline';
    return error.status === 403 ? 'password' : error.status === 429 ? 'tries' : 'offline';
  }
}
