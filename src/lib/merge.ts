// Keeps someone's devices in step. Each one remembers what the server had before its own changes. That tells a change made here from
// one made elsewhere, so both can be kept. Pure, so it can be tested in Node.
import type { Routine } from '../data/routines';
import type { SavedMeal } from './meals';
import type { Food, FoodEntry } from './nutrition';
import { mergeSteps, type StepDays } from './step-days.ts';
import type { State } from './store';
import { setCount, type Session } from './training.ts';

/** The profile as the server keeps it, with the food goals inside. */
type Saved = State['profile'] & Pick<State, 'foodGoals'>;
type Extras = Pick<State, 'exerciseNotes' | 'ownExercises' | 'measures' | 'program'>;
/** The things that are saved whole. */
type Docs = { profile: Saved; extras: Extras; routines: Routine[]; foods: Food[]; meals: SavedMeal[] };
type Name = keyof Docs;

/** What the server had before the changes that are still waiting here. Null where it had nothing yet. */
export type Base = { docs: { [K in Name]?: Docs[K] | null }; days: Record<string, FoodEntry[] | null>; sessions: Record<string, Session | null> };
/** What went to the server, and what came back: everything that is newer there. */
export type Sent = { docs: Partial<Docs>; days: Record<string, FoodEntry[]>; sessions: Record<string, Session>; steps: StepDays };
export type News = { at: number; docs: Partial<Docs>; days: { day: string; entries: FoodEntry[] }[]; sessions: Session[]; steps: { day: string; steps: number }[] };

/** Whether two things hold the same, whatever order their keys are in, because the server hands them back in an order of its own. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a, b] as Record<string, unknown>[];
  for (const key in x) if (!same(x[key], y[key])) return false;
  // Anything without a value is never sent, so it counts as missing.
  for (const key in y) if (y[key] !== undefined && x[key] === undefined) return false;
  return true;
}

/**
 * How to join two versions of something. `was` holds what they may have begun as: undefined when there was nothing, or nobody knows.
 * Where both sides changed the same thing, `here` stays.
 */
type Join<T> = (was: (T | undefined)[], here: T, there: T) => T;
type Keyed<T> = Record<string, T>;

/** Something that isn't there is undefined too, so this also settles what was added and what was removed. */
function pick<T>(was: (T | undefined)[], here: T | undefined, there: T | undefined) {
  const untouched = (x: T | undefined) => was.some((w) => same(w, x));
  return untouched(here) && !untouched(there) ? there : here;
}

function joinKeys<T>(was: (Keyed<T> | undefined)[], here: Keyed<T> = {}, there: Keyed<T> = {}, one: typeof pick<T> = pick): Keyed<T> {
  return Object.fromEntries([...new Set([...Object.keys(there), ...Object.keys(here)])].flatMap((key) => {
    const value = one(was.map((w) => w?.[key]), here[key], there[key]);
    return value === undefined ? [] : [[key, value]];
  }));
}

function joinLists<T>(idOf: (x: T) => string, newest: 'first' | 'last'): Join<T[]> {
  return (was, here, there) => {
    const [mine, theirs, ...before] = [here, there, ...was].map((list = []) => new Map(list.map((x) => [idOf(x), x])));
    const now = (id: string) => pick(before.map((w) => w.get(id)), mine.get(id), theirs.get(id)) ?? [];
    const kept = here.flatMap((x) => now(idOf(x)));
    const added = there.flatMap((x) => (mine.has(idOf(x)) ? [] : now(idOf(x))));
    return newest === 'first' ? [...added, ...kept] : [...kept, ...added];
  };
}

/** About two years. */
const WEIGH_INS = 700;
export const newestWeights = (weights: Keyed<number>) => Object.fromEntries(Object.keys(weights).sort().slice(-WEIGH_INS).map((day) => [day, weights[day]]));

const joinProfile: Join<Saved> = (was, here, there) => {
  // Setup was finished on another device while this one was still asking.
  if (!here.ready && there.ready) return there;
  const joined = joinKeys<unknown>(was, here, there) as Saved;
  const weights = newestWeights(joinKeys(was.map((w) => w?.weights), here.weights, there.weights));
  const last = Object.keys(weights).at(-1);
  return { ...joined, weights, kg: last ? weights[last] : joined.kg };
};

const joinExtras: Join<Extras> = (was, here, there) => ({
  exerciseNotes: joinKeys(was.map((w) => w?.exerciseNotes), here.exerciseNotes, there.exerciseNotes),
  ownExercises: joinLists<Extras['ownExercises'][0]>((e) => e.name, 'first')(was.map((w) => w?.ownExercises), here.ownExercises, there.ownExercises),
  measures: joinKeys(was.map((w) => w?.measures), here.measures, there.measures, (w, h, t) => {
    const day = joinKeys(w as (Keyed<number> | undefined)[], h as Keyed<number>, t as Keyed<number>);
    return Object.keys(day).length ? day : undefined;
  }),
  program: pick(was.map((w) => w?.program ?? null), here.program, there.program) ?? null,
});

const isStarter = (m: SavedMeal) => m.id.startsWith('starter-');
const joinMeals: Join<SavedMeal[]> = (was, here, there) => {
  const joined = joinLists<SavedMeal>((m) => m.id, 'first')(was, here, there);
  // Every phone begins with the same few meals. One that only one side still has was deleted on the other.
  return was.some(Boolean) ? joined : joined.filter((m) => !isStarter(m) || [here, there].every((list) => list.some((x) => x.id === m.id)));
};

const joinDays = joinLists<FoodEntry>((e) => e.id, 'last');
const joinSessions: Join<Session> = (was, here, there) => joinKeys<unknown>(was, here, there) as Session;

type Doc<T> = {
  /** Says that something in it still has to be sent. */
  flag: 'profilePending' | 'extrasPending' | 'routinesPending' | 'customFoodsPending' | 'mealsPending';
  read: (s: State) => T;
  write: (doc: T, s: State) => Partial<State>;
  join: Join<T>;
  /** Nothing in it that would be missed. */
  blank: (doc: T) => boolean;
};
const documents: { [K in Name]: Doc<Docs[K]> } = {
  profile: {
    flag: 'profilePending', join: joinProfile, blank: (p) => !p.ready,
    read: (s) => ({ ...s.profile, foodGoals: s.foodGoals }),
    // Something an older version saved may lack a setting that was added since.
    write: ({ foodGoals = undefined, ...profile }, s) => ({ profile: { ...s.profile, ...profile }, foodGoals: foodGoals ?? s.foodGoals }),
  },
  extras: {
    flag: 'extrasPending', join: joinExtras, write: (extras) => extras,
    read: ({ exerciseNotes, ownExercises, measures, program }) => ({ exerciseNotes, ownExercises, measures, program }),
    blank: (e) => !Object.keys(e.exerciseNotes).length && !e.ownExercises.length && !Object.keys(e.measures).length && !e.program,
  },
  routines: { flag: 'routinesPending', join: joinLists((r) => r.id, 'first'), read: (s) => s.routines, write: (routines) => ({ routines }), blank: (list) => !list.length },
  foods: { flag: 'customFoodsPending', join: joinLists((f) => f.name, 'first'), read: (s) => s.customFoods, write: (customFoods) => ({ customFoods }), blank: (list) => !list.length },
  meals: { flag: 'mealsPending', join: joinMeals, read: (s) => s.savedMeals, write: (savedMeals) => ({ savedMeals }), blank: (list) => list.every(isStarter) },
};
const names = Object.keys(documents) as Name[];

/** Adds to a change how things were before it, for whatever was still in step with the server until now. */
export function remember(s: State, patch: Partial<State>): Partial<State> {
  if (patch.base) return patch;
  const base: Base = { docs: { ...s.base.docs }, days: { ...s.base.days }, sessions: { ...s.base.sessions } };
  let first = false;
  const doc = <K extends Name>(name: K) => {
    const { flag, read } = documents[name];
    if (!patch[flag] || s[flag]) return;
    base.docs[name] = read(s);
    first = true;
  };
  names.forEach(doc);
  for (const day of patch.foodPending ?? []) {
    if (s.foodPending.includes(day)) continue;
    base.days[day] = s.food[day] ?? null;
    first = true;
  }
  const waiting = new Set(s.pending);
  const changed = new Set(patch.pending?.filter((id) => !waiting.has(id)));
  if (changed.size) {
    for (const id of changed) base.sessions[id] = null;
    for (const x of s.sessions) if (changed.has(x.id)) base.sessions[x.id] = x;
    first = true;
  }
  return first ? { ...patch, base } : patch;
}

/** The server takes this many workouts or days of food at a time, and this many days of steps. */
const [BATCH, STEP_BATCH] = [20, 200];
export const nothing: Sent = { docs: {}, days: {}, sessions: {}, steps: {} };
/** Whatever changed here and still has to be sent, or as much of it as fits in one go. */
export function outgoing(s: State): Sent {
  const docs: Partial<Docs> = {};
  const doc = <K extends Name>(name: K) => {
    if (s[documents[name].flag]) docs[name] = documents[name].read(s) as Partial<Docs>[K];
  };
  names.forEach(doc);
  const batch = new Set(s.pending.slice(0, BATCH));
  return {
    docs, days: Object.fromEntries(s.foodPending.slice(0, BATCH).map((day) => [day, s.food[day] ?? []])),
    sessions: Object.fromEntries(s.sessions.filter((x) => batch.has(x.id)).map((x) => [x.id, x])),
    steps: Object.fromEntries(s.stepsPending.slice(0, STEP_BATCH).map((day) => [day, s.steps[day]])),
  };
}
/** The same as the server wants it: each thing with how it was, so that nothing newer there is lost. */
export const letter = ({ docs, days, sessions, steps }: Sent, { since, base }: Pick<State, 'since' | 'base'>) => ({
  since, docs: Object.fromEntries(names.filter((name) => docs[name]).map((name) => [name, { to: docs[name], was: base.docs[name] ?? null }])),
  days: Object.entries(days).map(([day, to]) => ({ day, to, was: base.days[day] ?? null })),
  sessions: Object.values(sessions).map((to) => ({ to, was: base.sessions[to.id] ?? null })),
  steps: Object.entries(steps).map(([day, n]) => ({ day, steps: n })),
});

type Side<T> = {
  here: T; /** Changed here since `was`. */ waiting: boolean; was: T | null | undefined;
  sent: T | undefined; /** What the server has now, if it isn't what was sent or what this phone knew. */ there: T | undefined;
  /** This is the first answer, so nothing is known yet of what was removed elsewhere. */ first: boolean;
  /** This had been sent before, without an answer. The server may have had it, and have something newer by now. */ again: boolean;
};
type Settled<T> = Pick<Side<T>, 'here' | 'waiting' | 'was'>;
/** Where one thing stands after an answer. */
function settle<T>({ here, waiting, was, sent, there, first, again }: Side<T>, join: Join<T>, blank: (x: T) => boolean, finish = (x: T) => x): Settled<T> {
  if (there === undefined) {
    // It was saved, though it may have changed again since.
    if (sent !== undefined) return { here, waiting: !same(here, sent), was: sent };
    return first && !waiting && !blank(here) ? { here, waiting: true, was: null } : { here, waiting, was };
  }
  if (finish(there) === there && same(here, there)) return { here, waiting: false, was: there };
  const now = finish(waiting ? join([was ?? undefined, ...(again && sent ? [sent] : [])], here, there) : first ? join([undefined], there, here) : there);
  return { here: same(now, here) ? here : now, waiting: !same(now, there), was: there };
}

/** Takes in an answer from the server. `again` says that `sent` had already gone out before, and `count` brings a workout's calories up to date. */
export function receive(s: State, sent: Sent, news: News, again: boolean, count: (x: Session, profile: State['profile']) => Session): Partial<State> {
  const first = !s.since;
  const base: Base = { docs: {}, days: {}, sessions: {} };
  const out: Partial<State> = { since: news.at, base, sent: null };

  const doc = <K extends Name>(name: K) => {
    const { flag, read, write, join, blank } = documents[name];
    const before = { here: read(s), waiting: s[flag], was: s.base.docs[name], sent: sent.docs[name], there: news.docs[name], first, again } as Side<Docs[K]>;
    const { here, waiting, was } = settle(before, join, blank);
    if (here !== before.here) Object.assign(out, write(here, s));
    if (waiting !== s[flag]) out[flag] = waiting;
    if (waiting && was !== undefined) (base.docs as Record<string, unknown>)[name] = was;
  };
  names.forEach(doc);

  /** The same for a collection, where each thing is saved by itself. */
  const each = <T,>(ids: Iterable<string>, side: (id: string) => Omit<Side<T>, 'first' | 'again' | 'here'> & { here: T | undefined }, kept: Record<string, T | null>, join: Join<T>, blank: (x: T) => boolean, finish?: (x: T) => T) => {
    const [changed, waiting] = [new Map<string, T>(), [] as string[]];
    for (const id of ids) {
      // It may be something this phone never had.
      const { here, ...rest } = side(id);
      const now = settle({ ...rest, here: (here ?? rest.there) as T, first, again }, join, blank, finish);
      if (now.here !== here) changed.set(id, now.here);
      if (!now.waiting) continue;
      waiting.push(id);
      if (now.was !== undefined) kept[id] = now.was;
    }
    return { changed, waiting };
  };

  const eaten = new Map(news.days.map((d) => [d.day, d.entries]));
  const hungry = new Set(s.foodPending);
  const days = each<FoodEntry[]>(new Set([...hungry, ...eaten.keys(), ...(first ? Object.keys(s.food) : [])]), (day) => ({
    here: s.food[day] ?? (hungry.has(day) ? [] : undefined), waiting: hungry.has(day), was: s.base.days[day], sent: sent.days[day], there: eaten.get(day),
  }), base.days, joinDays, (list) => !list.length);
  if (days.changed.size) out.food = { ...s.food, ...Object.fromEntries(days.changed) };
  if (!same(days.waiting, s.foodPending)) out.foodPending = days.waiting;

  const profile = out.profile ?? s.profile;
  const [mine, theirs] = [s.sessions, news.sessions].map((list) => new Map(list.map((x) => [x.id, x])));
  const unsent = new Set(s.pending.filter((id) => mine.has(id)));
  const sessions = each<Session>(new Set([...unsent, ...theirs.keys(), ...(first ? mine.keys() : [])]), (id) => ({
    here: mine.get(id), waiting: unsent.has(id), was: s.base.sessions[id], sent: sent.sessions[id], there: theirs.get(id),
  }), base.sessions, joinSessions, () => false, (x) => count(x, profile));
  if (sessions.changed.size) out.sessions = [...new Map([...mine, ...sessions.changed]).values()].sort((a, b) => b.startedAt - a.startedAt);
  if (!same(sessions.waiting, s.pending)) out.pending = sessions.waiting;

  const counted = Object.fromEntries(news.steps.map((d) => [d.day, d.steps]));
  const { days: steps, raised } = mergeSteps(s.steps, counted);
  if (raised.length) out.steps = steps;
  const walked = (first ? Object.keys(steps) : s.stepsPending).filter((day) => steps[day] > Math.max(counted[day] ?? 0, sent.steps[day] ?? 0));
  if (!same(walked, s.stepsPending)) out.stepsPending = walked;

  // The workout under way here was finished on another device, with every set that is known here.
  const over = s.active && theirs.get(s.active.id);
  if (s.active && over && setCount(s.active.exercises) <= setCount(over.exercises)) out.active = null;
  return out;
}
