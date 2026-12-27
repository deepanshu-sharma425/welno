/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { programs } from '../src/data/programs.ts';
import { gear, staples } from '../src/data/staples.ts';
import { adapt } from '../src/lib/adapt.ts';
import { alternatives, targetLike } from '../src/lib/generate.ts';
import { dayPlan, isLightWeek, planIdOf, progressOf } from '../src/lib/programs.ts';
import { nextStep, suggestPart } from '../src/lib/progression.ts';
import { lastTime } from '../src/lib/records.ts';
import { setsFrom, sqliteSetLog, webSetLog, type Database } from '../src/lib/set-log.ts';
import { blockOf, restOfRound, setSeconds, upNext, type ExerciseLog, type Kind, type Muscle, type Part, type Session, type SetEntry, type Target } from '../src/lib/training.ts';
import { isCold, warmUps } from '../src/lib/warmup.ts';

const DAY = 86_400_000;
const now = new Date(2026, 5, 18, 18).getTime();
const rows = JSON.parse(readFileSync(new URL('../src/data/exercises.json', import.meta.url), 'utf8')) as [string, string, Kind, Muscle[], Muscle[]][];
const all = rows.map(([name, equipment, kind, primary, secondary]) => ({ name, equipment, kind, primary, secondary }));
const byName = new Map(all.map((e) => [e.name, e]));
const library = (name: string) => byName.get(name);
const p = (reps: number, kg = 0, seconds = 0): Part => ({ reps, kg, seconds });
const sets = (n: number, part: Part, rir?: number): SetEntry[] => Array.from({ length: n }, () => ({ parts: [part], ...(rir !== undefined && { rir }) }));
const log = (done: SetEntry[], target: Partial<Target> = {}, name = 'Barbell Bench Press - Medium Grip'): ExerciseLog => ({
  name, kind: 'reps', primary: library(name)!.primary, secondary: library(name)!.secondary, target: { sets: 3, reps: 10, kg: 40, seconds: 0, ...target }, sets: done,
});
const session = (startedAt: number, planId: string | null, ...exercises: ExerciseLog[]): Session => ({
  id: `s${startedAt}`, planId, title: 'x', category: 'Strength', plannedMinutes: 40, startedAt, seconds: 2400, effort: 7, kcal: 200, exercises,
});

test('reps left in the tank speed progress up or hold it', () => {
  assert.deepEqual(nextStep(log(sets(3, p(10, 60), 3))), { kind: 'weight', by: 5 });
  assert.deepEqual(nextStep(log(sets(3, p(10, 60), 2))), { kind: 'weight', by: 2.5 });
  assert.equal(nextStep(log(sets(3, p(10, 60), 0))), null, 'nothing left means the same again');
  assert.deepEqual(nextStep(log(sets(3, p(10, 10), 4))), { kind: 'weight', by: 2.5 }, 'light weights never jump two steps');
  assert.deepEqual(nextStep(log(sets(3, p(10), 4))), { kind: 'reps', by: 2 });
  assert.deepEqual(nextStep(log([...sets(1, p(10, 60), 4), ...sets(2, p(10, 60))])), { kind: 'weight', by: 2.5 }, 'one answer out of three isn’t enough');
  assert.equal(suggestPart(0, { ...p(10, 40) }, log(sets(3, p(10, 60), 3))).kg, 65);
});

test('reps left are saved with the first part of a set, on phones that had the app before too', () => {
  const old = new DatabaseSync(':memory:');
  old.exec(`create table sets (id text primary key, workout_id text not null, title text not null, started_at integer not null, exercise text not null,
    set_no integer not null, part_no integer not null, reps integer not null, kg real not null, seconds integer not null,
    changed_at integer not null, deleted integer not null default 0, sent integer not null default 0)`);
  const db = (d: DatabaseSync): Database => ({
    execSync: (sql) => d.exec(sql), runSync: (sql, params) => d.prepare(sql).run(...params),
    getAllSync: <T,>(sql: string, params: (string | number | null)[]) => d.prepare(sql).all(...params) as T[],
    withTransactionSync: (work) => work(),
  });
  const kept = new Map<string, string>();
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  for (const l of [sqliteSetLog(db(old)), webSetLog(storage)]) {
    const w = { id: 'w', title: 'Push', startedAt: now };
    l.save(w, 'Bench', [{ parts: [p(10, 40), p(8, 30)] }], now);
    l.sent(l.pending(10));
    l.save(w, 'Bench', [{ parts: [p(10, 40), p(8, 30)], rir: 0 }], now + 1);
    assert.deepEqual(l.pending(10).map((r) => [r.partNo, r.rir]), [[1, 0]], 'only the row that changed is sent again');
    assert.deepEqual(setsFrom(l.rows('w')).get('Bench'), [{ parts: [p(10, 40), p(8, 30)], rir: 0 }]);
    l.save(w, 'Bench', [{ parts: [p(10, 40), p(8, 30)] }], now + 2);
    assert.deepEqual(setsFrom(l.rows('w')).get('Bench'), [{ parts: [p(10, 40), p(8, 30)] }], 'the answer can be taken back');
  }
});

test('warm-ups climb to the working weight without reaching it', () => {
  assert.deepEqual(warmUps(100, 'Barbell').map((s) => [s.kg, s.reps]), [[20, 10], [45, 8], [65, 5], [85, 2]]);
  assert.deepEqual(warmUps(20, 'Barbell'), [], 'the empty bar needs no warm-up');
  assert.deepEqual(warmUps(10, 'Dumbbell'), []);
  assert.deepEqual(warmUps(0, 'Bodyweight'), []);
  for (let kg = 15; kg <= 250; kg += 2.5) for (const e of ['Barbell', 'Dumbbell', 'Machine']) {
    const list = warmUps(kg, e);
    assert.ok(list.every((s, i) => s.kg < kg && s.kg > (list[i - 1]?.kg ?? 0)), `${kg} ${e}`);
  }
  const bench = log([]);
  const list = [bench, log([], {}, 'Triceps Pushdown'), log([], {}, 'Barbell Squat')];
  assert.deepEqual(list.map((_, i) => isCold(list, i)), [true, false, true], 'the bench warmed the triceps up already');
});

const [A, B, C, D] = ['Barbell Curl', 'Triceps Pushdown', 'Plank', 'Barbell Squat'];
test('a superset alternates, then rests, then moves on', () => {
  const list = (a: number, b: number) => [log(sets(a, p(10, 20)), { link: true }, A), log(sets(b, p(10, 20)), {}, B), log([], {}, D)];
  assert.deepEqual([0, 1, 2].map((i) => blockOf([true, undefined, undefined], i)), [[0, 1], [0, 1], [2, 2]]);
  assert.deepEqual(blockOf([true, true], 0), [0, 1], 'a link to nothing is ignored');
  assert.equal(restOfRound(list(1, 0), A)?.name, B);
  assert.equal(restOfRound(list(1, 1), B), null, 'the round is over');
  assert.equal(upNext(list(1, 1), B)?.name, A);
  assert.equal(restOfRound(list(1, 2), B)?.name, A, 'the order inside a round is up to them');
  assert.equal(upNext(list(3, 3), B)?.name, D);
  assert.equal(restOfRound([log(sets(3, p(5)), { link: true, sets: 3 }, A), log(sets(2, p(5)), { sets: 2 }, B)], A), null, 'an exercise with fewer sets drops out');
  const curl = library(A)!;
  assert.ok(setSeconds({ ...p(10, 20), link: true }, curl, 'Build muscle') < setSeconds(p(10, 20), curl, 'Build muscle'));
});

test('swaps do the same job with the equipment there is', () => {
  const bench = 'Barbell Bench Press - Medium Grip';
  const gym = alternatives(bench, ['Dumbbell Bench Press'], [...gear], all);
  assert.ok(gym.length >= 5 && !gym.includes('Dumbbell Bench Press') && !gym.includes(bench));
  assert.match(gym[0], /press/i, 'the same movement comes first');
  const home = alternatives(bench, [], [], all);
  assert.ok(home.length > 1 && home.every((n) => library(n)!.equipment === 'Bodyweight'), home.join());
  for (const name of [bench, 'Running, Treadmill', 'Cat Stretch', 'Hyperextensions (Back Extensions)'].filter(library)) {
    const list = alternatives(name, [], [...gear], all);
    assert.ok(list.length > 0 && list.every((n) => library(n)!.kind === library(name)!.kind), name);
  }
  assert.deepEqual(alternatives('Nothing', [], [...gear], all), []);
});

test('a stand-in keeps the plan and gets its own weight', () => {
  const plan: Target = { sets: 4, reps: 8, kg: 60, seconds: 0, planned: 3, link: true };
  assert.deepEqual(targetLike('Dumbbell Bench Press', plan, library, 'Build muscle', []), { sets: 4, reps: 8, kg: 10, seconds: 0, link: true });
  const known = [session(now - 3 * DAY, null, log(sets(3, p(8, 22.5)), { reps: 8 }, 'Dumbbell Bench Press'))];
  assert.equal(targetLike('Dumbbell Bench Press', plan, library, 'Build muscle', known).kg, 22.5);
  assert.deepEqual(targetLike('Walking, Outdoor', { sets: 1, reps: 0, kg: 0, seconds: 900, km: 2 }, library, 'Build muscle', []), { sets: 1, reps: 0, kg: 0, seconds: 900 });
  assert.equal(targetLike(C, plan, library, 'Build muscle', []).seconds, 45);
});

test('every programme uses real exercises that its equipment allows', () => {
  assert.equal(new Set(programs.map((x) => x.id)).size, programs.length);
  const needs = new Map(Object.values(staples).flat().map(([name, kit]) => [name, kit]));
  for (const program of programs) {
    assert.ok(!program.waves || program.waves.length === program.weeks, program.id);
    for (const { title, items } of program.days) {
      assert.equal(new Set(items.map((i) => i.name)).size, items.length, title);
      assert.ok(!items.at(-1)!.link, title);
      for (const { name, link, seconds } of items) {
        assert.ok(library(name), name);
        assert.ok(!seconds || !link);
        // A row with one arm needs no bench at home, but these plans don't rely on that.
        for (const g of needs.get(name) ?? []) assert.ok(program.gear.includes(g), `${program.id}: ${name} needs ${g}`);
        if (library(name)!.equipment === 'Bodyweight') continue;
        assert.ok(needs.has(name), `${name} isn’t a well-known exercise`);
      }
    }
  }
});

test('a programme remembers which days were done, skipped and come next', () => {
  const [basics] = programs;
  const start = now - 20 * DAY;
  const active = { id: basics.id, startedAt: start, skipped: ['0:1'], lighter: false };
  const did = (daysAgo: number, day: number) => session(now - daysAgo * DAY, planIdOf(basics, day));
  assert.deepEqual(progressOf(basics, active, []).next, { week: 0, day: 0 });
  const history = [did(3, 1), did(5, 0), did(10, 2), did(18, 0), did(40, 0)];
  const at = progressOf(basics, active, history);
  assert.deepEqual(at.weeks[0].map((c) => c.state), ['done', 'skipped', 'done']);
  assert.deepEqual(at.weeks[1].map((c) => c.state), ['done', 'done', 'open'], 'one from before the start doesn’t count');
  assert.deepEqual([at.next, at.done, at.total], [{ week: 1, day: 2 }, 4, 24]);
  const every = Array.from({ length: 30 }, (_, i) => did(19 - i / 2, i % 3));
  assert.deepEqual([progressOf(basics, { ...active, skipped: [] }, every).next, progressOf(basics, { ...active, skipped: [] }, every).left], [null, 0]);
});

test('reps fall and weight rises over a programme, with lighter weeks when asked for', () => {
  const basics = programs[0];
  const squat = (week: number, lighter = false) => dayPlan(basics, { week, day: 0 }, lighter, library).items[0];
  assert.deepEqual([squat(0).reps, squat(4).reps, squat(0).kg], [10, 8, 20]);
  assert.deepEqual([3, 7].map((w) => isLightWeek(basics, w, true)), [true, false], 'the last week is never light');
  assert.ok(!isLightWeek(basics, 3, false));
  const light = squat(3, true);
  assert.deepEqual([light.sets, light.easy], [2, true]);

  const done = (week: number, kg: number, reps = 10) => session(now - (30 - week * 7) * DAY, 'p:basics:0', log(sets(3, p(reps, kg)), squat(week), D));
  // Ten reps at 60 kg is worth about 80 kg once, which is 62.5 kg for eight.
  assert.equal(suggestPart(0, squat(4), done(2, 60).exercises[0]).kg, 62.5);
  assert.equal(suggestPart(0, light, done(2, 60).exercises[0]).kg, 50);
  // After sets of eight, ten reps already mean less weight. A lighter week goes below that.
  const eights = log(sets(3, p(8, 102.5)), { reps: 8 });
  assert.deepEqual([squat(0), light].map((t) => suggestPart(0, t, eights).kg), [95, 82.5]);
  const easy = session(now - 3 * DAY, 'p:basics:0', log(sets(2, p(10, 50)), light, D));
  assert.equal(lastTime(D, [easy, done(2, 60)])!.log.sets[0].parts[0].kg, 60, 'the lighter week is passed over');
  assert.equal(nextStep(easy.exercises[0]), null);
  assert.deepEqual(adapt([light], 'p:basics:0', [done(2, 60)], now).items, [light], 'ratings leave a lighter week alone');
  // Fewer reps never mean a big jump, however well the last set went.
  assert.ok(suggestPart(0, { ...squat(0), reps: 3 }, done(0, 100, 12).exercises[0]).kg <= 110);
  // Without a programme, fewer reps keep the weight.
  assert.equal(suggestPart(0, { ...p(5, 40), sets: 3 } as Target, log(sets(3, p(8, 60)), { reps: 10 })).kg, 60);
});
