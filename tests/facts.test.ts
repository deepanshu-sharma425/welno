/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { factsFor, type Known } from '../src/lib/facts.ts';
import { reminderTimes } from '../src/lib/remind-days.ts';
import type { Session } from '../src/lib/training.ts';

const DAY = 86_400_000;
const now = new Date(2026, 5, 18, 18).getTime(); // a Thursday
const words = { show: (kg: number) => `${kg} kg`, lift: (kg: number) => `${kg} kg` };
const session = (daysAgo: number): Session => ({
  id: `d${daysAgo}`, planId: 'p:basics:0', title: 'Full body A', category: 'Strength', plannedMinutes: 40, startedAt: now - daysAgo * DAY, seconds: 2400, effort: 7, kcal: 200,
  exercises: Array.from({ length: 12 }, (_, i) => ({
    name: `Lift ${i}`, kind: 'reps' as const, primary: ['chest' as const], secondary: [], target: { sets: 3, reps: 10, kg: 40, seconds: 0 },
    sets: Array.from({ length: 3 }, () => ({ parts: [{ reps: 10, kg: 42.5, seconds: 0 }], rir: 2 })),
  })),
});
const known: Known = {
  sessions: Array.from({ length: 40 }, (_, i) => session(i + 1)),
  food: { '2026-06-18': [{ id: 'a', meal: 'Lunch', count: 2, portion: { label: 'katori', grams: 150 }, food: { name: 'Dal', kcal: 100, protein: 6, carbs: 15, fat: 2, portions: [] } }] },
  foodGoals: { kcal: 2400, protein: 130, carbs: 300, fat: 70 }, program: { id: 'basics', startedAt: now - 60 * DAY, skipped: [], lighter: false },
  profile: { kg: 72, cm: 175, born: 1998, sex: 'Male', weights: { '2026-06-01': 73, '2026-06-15': 72 }, target: null, goal: 'Build muscle', gymDays: 4, gear: ['Barbell'], minutes: 45 },
};

test('the coach gets real numbers, in the person’s units, and stays within its limits', () => {
  const facts = factsFor(known, words, now);
  assert.equal(facts.lastWorkouts.length, 5);
  assert.equal(facts.lastWorkouts[0].daysAgo, 1);
  assert.equal(facts.lastWorkouts[0].exercises[0], 'Lift 0: 10 x 42.5 kg with 2 left, 10 x 42.5 kg with 2 left, 10 x 42.5 kg with 2 left');
  assert.deepEqual(facts.foodLogged, [{ daysAgo: 0, kcal: 300, protein: 18, carbs: 45, fat: 6 }]);
  assert.equal(facts.programme?.name, 'Full body basics');
  assert.ok(facts.stillRecovering[0].startsWith('Chest'));
  // The server takes 30,000 characters with the conversation, and Groq 8,000 tokens a minute.
  assert.ok(JSON.stringify(facts).length < 9000, String(JSON.stringify(facts).length));
});

test('the coach never gets a name, an email or health data from the phone', () => {
  const extra = { ...known, account: { name: 'Secret Name', email: 'secret@example.com' }, bodyDays: { '2026-06-18': { sleep: 400 } }, profile: { ...known.profile, name: 'Secret Name' } };
  assert.doesNotMatch(JSON.stringify(factsFor(extra, words, now)), /secret|sleep|heart/i);
  const young = factsFor({ ...known, profile: { ...known.profile, born: 2011, kg: 45 } }, words, now);
  assert.deepEqual([young.person.under18, young.person.weightRange], [true, 'below healthy']);
  assert.ok(factsFor({ ...known, sessions: [], food: {}, program: null }, words, now), 'a new account works too');
});

test('reminders cover four weeks and leave out days that are done', () => {
  const at = new Date(2026, 5, 18, 12); // Thursday noon
  const all = reminderTimes({ days: [0, 3], at: 18 * 60 + 30 }, false, at);
  assert.equal(all.length, 8);
  assert.deepEqual([all[0].getDay(), all[0].getHours(), all[0].getMinutes(), all[0].getDate()], [4, 18, 30, 18]);
  assert.equal(reminderTimes({ days: [0, 3], at: 18 * 60 + 30 }, true, at)[0].getDate(), 22, 'already trained today');
  assert.equal(reminderTimes({ days: [3], at: 9 * 60 }, false, at)[0].getDate(), 25, 'this morning has passed');
  assert.deepEqual(reminderTimes({ days: [], at: 600 }, false, at), []);
});
