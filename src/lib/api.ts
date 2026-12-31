import { isCoachNote } from './validation';
import { workoutMinutes, averageKg, previousOf, setCount, volumeKg, type ExerciseLog, type Session } from './training';
import type { Assessment } from '@/ml/coach';
import type { SetRow } from './set-log';
import { setLog } from './set-store';
import { sessionHeaders } from './auth-client';
import { describeNext, describeSet, duration, weightIn, type Weight } from './format';
import { letter, nothing, outgoing, receive, type News } from './merge';
import { outcome } from './progression';
import { countKcal, get, needsCount, resumeFrom, set, unsent, type CoachNote } from './store';
import { shownElsewhere } from './trophies';
import { trophiesOf } from './use-trophies';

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

let syncing: Promise<boolean> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const [SOONEST, LATEST] = [5_000, 300_000];
let retryIn = SOONEST;
/** Ask what changed on the person's other devices, even with nothing to send. True at first, so opening the app always asks. */
let curious = true;
/** When the server last said. */
let told = 0;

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
/** For someone coming back to the app: also asks what changed on their other devices, unless it only just did. */
export function refresh(): Promise<boolean> {
  // During a workout people come and go all the time, and this is the phone they're using.
  if (Date.now() - told > (get().active ? 300_000 : 15_000)) curious = true;
  return sync();
}
/** The connection came back, so don't wait for the next retry. */
export function syncNow() {
  retryIn = SOONEST;
  void refresh();
}
/** For changes that come in bursts, such as sets. */
export function syncSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), 1_500);
}

/** How often a change may be refused in a row. Once is normal, when two devices changed the same thing. */
const TRIES = 4;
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
    for (let tries = 0; curious || unsent(get()) > get().setsWaiting; ) {
      if (tries === TRIES) return false;
      tries = (await exchange()) ? 0 : tries + 1;
    }
    return true;
  } catch {
    return false;
  }
}

/** Sends what changed here and takes in what changed elsewhere. False when something was refused, because the server had a newer one. */
async function exchange(): Promise<boolean> {
  const { account, since, sent: unanswered } = get();
  // The first time, listen before saying anything.
  const sent = unanswered ?? (since ? outgoing(get()) : nothing);
  if (unsent(get())) set({ sent });
  const news = await call<News>('/api/sync', letter(sent, get())).catch((error) => {
    // Turned down, so the server has none of it. Without any answer, it might.
    if (error instanceof Refused && error.status < 500) set({ sent: null });
    throw error;
  });
  if (get().account?.id !== account?.id) throw new Error('Someone else has logged in');
  curious = false;
  told = Date.now();
  const before = get();
  const change = receive(before, sent, news, unanswered !== null, (s, profile) => (needsCount(s) ? countKcal(s, profile) : s));
  const [mine, joined] = [trophiesOf(before), trophiesOf({ ...before, ...change })];
  // Trophies that come in with it were celebrated on the device that won them.
  set(before.shown && joined !== mine ? { ...change, shown: shownElsewhere(before.shown, mine, joined) } : change);
  return !Object.keys(news.docs).some((name) => name in sent.docs) && !news.days.some((d) => d.day in sent.days) && !news.sessions.some((s) => s.id in sent.sessions);
}

/** Downloads the account's data after a login, and joins it with what is already here. */
export async function pull(): Promise<void> {
  const [{ sets }] = await Promise.all([call<{ sets: SetRow[] }>('/api/sets'), exchange()]);
  set({ needsPull: false });
  // A workout started on another phone, or before the app was reinstalled.
  resumeFrom(sets);
}

const describe = (exercises: ExerciseLog[], w: Weight) =>
  exercises.slice(0, 20).map((e) => ({
    name: e.name,
    target: e.target.seconds ? `${e.target.sets} sets of ${duration(e.target.seconds)}` : `${e.target.sets} sets of ${e.target.reps} reps`,
    done: e.sets.map((s) => describeSet(s, w)),
  }));
const digest = (s: Session, w: Weight) => ({
  minutes: workoutMinutes(s.seconds), effortOutOf10: s.effort, sets: setCount(s.exercises),
  totalLifted: w.show(volumeKg(s.exercises)), averageWeight: w.show(averageKg(s.exercises)), exercises: describe(s.exercises, w),
});

const inFlight = new Map<string, Promise<void>>();

/** Fetches the written note once per session and keeps it on the phone. */
export function fetchNote(s: Session, a: Assessment): Promise<void> {
  const owner = get().account?.id;
  if (isCoachNote(get().notes[s.id])) return Promise.resolve();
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
          const same = kg ? `Stay at ${w.lift(kg)}` : log.target.kg ? 'Use your usual weight' : 'Same again';
          return { ...e, result: outcome(log), nextTime: `${e.target}. ${describeNext(log, w) ?? same}.` };
        }),
        verdict: a.verdict, score: a.score, mainIssues: a.improvements, previousSession: previous ? digest(previous, w) : null,
      },
  })
    .then((note) => {
      if (!isCoachNote(note)) throw new Error('Invalid coach note');
      if (get().account?.id === owner && get().sessions.some((item) => item.id === s.id)) {
        set({ notes: { ...get().notes, [s.id]: note } });
      }
    })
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
