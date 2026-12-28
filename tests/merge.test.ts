/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { letter, newestWeights, nothing, outgoing, receive, remember, same, type News, type Sent } from '../src/lib/merge.ts';
import type { State } from '../src/lib/store';

type Json = Record<string, any>;
const copy = <T,>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const profile = { name: null, kg: 70, cm: 170, born: null, sex: null, weights: {}, target: null, units: 'Metric', goal: 'Build muscle', gymDays: 3, gear: ['Bench'], minutes: 45, ready: false };
const starter = (n: number) => ({ id: `starter-${n}`, name: `Meal ${n}`, items: [] });
const empty = () => ({
  sessions: [], routines: [], active: null, food: {}, customFoods: [], foodGoals: { kcal: 2000, protein: 100, carbs: 250, fat: 65 }, savedMeals: [starter(1), starter(2)], profile,
  exerciseNotes: {}, ownExercises: [], measures: {}, program: null, steps: {},
  foodPending: [], customFoodsPending: false, mealsPending: false, profilePending: false, extrasPending: false, routinesPending: false, pending: [], stepsPending: [],
  since: 0, base: { docs: {}, days: {}, sessions: {} }, sent: null,
}) as unknown as State;
const workout = (id: string, startedAt: number, more: Json = {}) => ({ id, startedAt, title: id, exercises: [], kcal: 100, ...more }) as unknown as State['sessions'][0];

/** The server's side of /api/sync, as the SQL does it. */
class Server {
  now = 1000;
  rows = new Map<string, { data: any; changed: number }>();
  ask(l: Json): News {
    const now = ++this.now;
    const save = (key: string, to: unknown, was: unknown) => {
      const old = this.rows.get(key);
      if (!old || same(old.data, to) || same(old.data, was)) this.rows.set(key, { data: copy(to), changed: now });
    };
    const asked = new Set<string>();
    const put = (key: string, to: unknown, was: unknown) => (asked.add(key), save(key, to, was));
    for (const [name, c] of Object.entries(l.docs as Json)) put(`doc/${name}`, c.to, c.was);
    for (const d of l.days) put(`day/${d.day}`, d.to, d.was);
    for (const s of l.sessions) put(`session/${s.to.id}`, s.to, s.was);
    for (const d of l.steps) {
      asked.add(`steps/${d.day}`);
      const old = this.rows.get(`steps/${d.day}`);
      if (!old || old.data < d.steps) this.rows.set(`steps/${d.day}`, { data: d.steps, changed: now });
    }
    const fresh = (kind: string) => [...this.rows].filter(([key, r]) => key.startsWith(`${kind}/`) && r.changed !== now && (r.changed > l.since || asked.has(key))).map(([key, r]) => [key.slice(kind.length + 1), copy(r.data)] as const);
    return {
      at: now - 3, docs: Object.fromEntries(fresh('doc')), days: fresh('day').map(([day, entries]) => ({ day, entries })), sessions: fresh('session').map(([, s]) => s),
      steps: fresh('steps').map(([day, steps]) => ({ day, steps })),
    };
  }
}

type Mail = { sent: Sent; again: boolean; letter: Json };
/** A phone or a browser, with the few parts of the store that matter here. */
class Device {
  s = empty();
  server: Server;
  constructor(server: Server) {
    this.server = server;
  }
  set(patch: Partial<State>) {
    this.s = { ...this.s, ...remember(this.s, patch) };
  }
  get waiting() {
    const s = this.s;
    return s.foodPending.length + s.pending.length + s.stepsPending.length + Number(s.profilePending) + Number(s.extrasPending) + Number(s.routinesPending) + Number(s.customFoodsPending) + Number(s.mealsPending);
  }
  /** What goes out next, and whether it has gone out before. */
  send() {
    const again = this.s.sent !== null;
    const sent = this.s.sent ?? (this.s.since ? outgoing(this.s) : nothing);
    this.set({ sent: copy(sent) });
    return { sent, again, letter: copy(letter(sent, this.s)) };
  }
  take({ sent, again }: Mail, news: News) {
    this.set(receive(this.s, sent, news, again, (x) => x));
  }
  /** Asks once, and again until everything is sent. */
  sync() {
    let rounds = 0;
    do {
      assert.ok(++rounds < 20, 'it keeps asking');
      const mail = this.send();
      this.take(mail, this.server.ask(mail.letter));
    } while (this.waiting);
    return rounds;
  }
  weigh(day: string, kg: number) {
    const weights = newestWeights({ ...this.s.profile.weights, [day]: kg });
    this.set({ profile: { ...this.s.profile, kg: Object.values(weights).at(-1)!, weights, ready: true }, profilePending: true });
  }
  change(patch: Partial<State['profile']>) {
    this.set({ profile: { ...this.s.profile, ...patch }, profilePending: true });
  }
  eat(day: string, id: string, count = 1) {
    const list = this.s.food[day] ?? [];
    const entry = { id, meal: 'Lunch', count } as any;
    this.set({ food: { ...this.s.food, [day]: list.some((e) => e.id === id) ? list.map((e) => (e.id === id ? entry : e)) : [...list, entry] }, foodPending: [...new Set([...this.s.foodPending, day])] });
  }
  uneat(day: string, id: string) {
    this.set({ food: { ...this.s.food, [day]: (this.s.food[day] ?? []).filter((e) => e.id !== id) }, foodPending: [...new Set([...this.s.foodPending, day])] });
  }
  routine(id: string, title = id) {
    const r = { id, title, summary: '', items: [] };
    this.set({ routines: this.s.routines.some((x) => x.id === id) ? this.s.routines.map((x) => (x.id === id ? r : x)) : [r, ...this.s.routines], routinesPending: true });
  }
  unroutine(id: string) {
    this.set({ routines: this.s.routines.filter((r) => r.id !== id), routinesPending: true });
  }
  note(name: string, text: string | null) {
    const { [name]: _, ...others } = this.s.exerciseNotes;
    this.set({ exerciseNotes: text ? { ...others, [name]: text } : others, extrasPending: true });
  }
  train(id: string, at: number, more?: Json) {
    this.set({ sessions: [workout(id, at, more), ...this.s.sessions.filter((x) => x.id !== id)], pending: [...new Set([...this.s.pending, id])] });
  }
  walk(day: string, n: number) {
    if (n > (this.s.steps[day] ?? 0)) this.set({ steps: { ...this.s.steps, [day]: n }, stepsPending: [...new Set([...this.s.stepsPending, day])] });
  }
}
const pair = () => {
  const server = new Server();
  const [phone, web] = [new Device(server), new Device(server)];
  phone.weigh('2026-12-20', 80);
  phone.routine('legs');
  phone.eat('2026-12-20', 'roti');
  phone.train('w1', 1);
  phone.sync();
  web.sync();
  return { server, phone, web };
};
const ids = (list: { id: string }[]) => list.map((x) => x.id);

test('two versions are the same whatever order their keys are in', () => {
  assert.ok(same({ a: 1, b: [1, { c: 2, d: undefined }] }, { b: [1, { c: 2 }], a: 1 }));
  assert.ok(same(undefined, undefined));
  for (const [a, b] of [[{ a: 1 }, { a: 2 }], [{ a: 1 }, {}], [{}, { a: 1 }], [[], {}], [null, {}], [undefined, null], [[1, 2], [1]], ['1', 1], [{ a: null }, {}]]) assert.ok(!same(a, b), JSON.stringify([a, b]));
});

test('someone who logs in on another device finds everything there, and nothing to send', () => {
  const { phone, web } = pair();
  assert.equal(web.waiting, 0);
  assert.deepEqual([web.s.profile, web.s.routines, web.s.food, web.s.sessions], [phone.s.profile, phone.s.routines, phone.s.food, phone.s.sessions].map(copy));
  assert.ok(web.s.profile.ready, 'no second setup');
  assert.deepEqual(ids(web.s.savedMeals), ['starter-1', 'starter-2']);
});

test('a change on the website shows on a phone that was logged in all along, and stays', () => {
  const { phone, web } = pair();
  web.weigh('2026-12-28', 78.4);
  web.change({ goal: 'Lose fat' });
  web.routine('push');
  web.eat('2026-12-28', 'dal');
  web.sync();
  phone.sync();
  assert.deepEqual([phone.s.profile.kg, phone.s.profile.goal, ids(phone.s.routines), ids(phone.s.food['2026-12-28'])], [78.4, 'Lose fat', ['push', 'legs'], ['dal']]);
  // The phone's next change used to send its old profile and lists over all of this.
  phone.change({ gymDays: 5 });
  phone.routine('pull');
  phone.sync();
  web.sync();
  for (const d of [phone, web]) assert.deepEqual([d.s.profile.kg, d.s.profile.goal, d.s.profile.gymDays, ids(d.s.routines)], [78.4, 'Lose fat', 5, ['pull', 'push', 'legs']]);
});

test('changes made on both at the same time are both kept', () => {
  const { phone, web } = pair();
  phone.eat('2026-12-20', 'rice');
  phone.weigh('2026-12-27', 79);
  phone.note('Squat', 'Seat 4');
  web.eat('2026-12-20', 'curd');
  web.weigh('2026-12-28', 78);
  web.note('Bench', 'Slow');
  web.change({ cm: 181 });
  phone.sync();
  assert.ok(web.sync() <= 3, 'one refusal, then it goes through');
  phone.sync();
  for (const d of [phone, web]) {
    assert.deepEqual(ids(d.s.food['2026-12-20']).sort(), ['curd', 'rice', 'roti']);
    assert.deepEqual(d.s.exerciseNotes, { Squat: 'Seat 4', Bench: 'Slow' });
    assert.deepEqual(d.s.profile.weights, { '2026-12-20': 80, '2026-12-27': 79, '2026-12-28': 78 });
    assert.deepEqual([d.s.profile.kg, d.s.profile.cm], [78, 181]);
  }
});

test('a step target set on one device wins over a device where nobody has set one', () => {
  const { phone, web } = pair();
  web.change({ stepTarget: 7777 });
  phone.change({ minutes: 60 });
  web.sync();
  phone.sync();
  web.sync();
  for (const d of [phone, web]) assert.deepEqual([d.s.profile.stepTarget, d.s.profile.minutes], [7777, 60]);
});

test('what was deleted on one stays deleted on both', () => {
  const { phone, web } = pair();
  phone.routine('push');
  phone.sync();
  web.sync();
  web.unroutine('legs');
  web.uneat('2026-12-20', 'roti');
  web.set({ savedMeals: web.s.savedMeals.slice(1), mealsPending: true });
  // The phone has changes of its own in the same lists.
  phone.routine('pull');
  phone.eat('2026-12-20', 'rice');
  phone.set({ savedMeals: [{ id: 'mine', name: 'Mine', items: [] }, ...phone.s.savedMeals], mealsPending: true });
  web.sync();
  phone.sync();
  web.sync();
  for (const d of [phone, web]) {
    assert.deepEqual(ids(d.s.routines), ['pull', 'push']);
    assert.deepEqual(ids(d.s.food['2026-12-20']), ['rice']);
    assert.deepEqual(ids(d.s.savedMeals), ['mine', 'starter-2']);
  }
});

test('the weight follows the newest weigh-in, also when that one is deleted elsewhere', () => {
  const { phone, web } = pair();
  web.weigh('2026-12-28', 60);
  web.sync();
  phone.sync();
  assert.equal(phone.s.profile.kg, 60);
  phone.set({ profile: { ...phone.s.profile, weights: { '2026-12-20': 80 }, kg: 80 }, profilePending: true });
  web.change({ minutes: 60 });
  web.sync();
  phone.sync();
  web.sync();
  for (const d of [phone, web]) assert.deepEqual([d.s.profile.kg, d.s.profile.weights, d.s.profile.minutes], [80, { '2026-12-20': 80 }, 60]);
});

test('an app from before this keeps what only it has, the first time it asks', () => {
  const { server, phone, web } = pair();
  // The phone as an older version left it, after the website sent lists that lacked some of the phone's things.
  phone.s = { ...phone.s, since: 0, base: { docs: {}, days: {}, sessions: {} }, program: { id: 'basics', startedAt: 1, skipped: [], lighter: false } };
  server.rows.set('doc/routines', { data: [{ id: 'web', title: 'web', summary: '', items: [] }], changed: ++server.now });
  server.rows.set('doc/profile', { data: { ...copy(web.s.profile), foodGoals: web.s.foodGoals, goal: 'Get stronger', weights: { '2026-12-28': 77 }, kg: 77 }, changed: ++server.now });
  server.rows.delete('session/w1');
  phone.sync();
  web.sync();
  for (const d of [phone, web]) {
    assert.deepEqual(ids(d.s.routines), ['legs', 'web']);
    assert.deepEqual([d.s.profile.goal, d.s.profile.kg, d.s.profile.weights], ['Get stronger', 77, { '2026-12-20': 80, '2026-12-28': 77 }]);
    assert.deepEqual(ids(d.s.sessions), ['w1']);
    assert.equal(d.s.program?.id, 'basics');
  }
  // Something that was waiting to be sent by the older version, with no word of how it was before.
  phone.s = { ...phone.s, since: 0, base: { docs: {}, days: {}, sessions: {} }, routines: [{ id: 'late', title: 'late', summary: '', items: [] }], routinesPending: true };
  phone.sync();
  assert.deepEqual(ids(phone.s.routines), ['legs', 'web', 'late']);
});

test('a workout and its note, changed on two devices', () => {
  const { phone, web } = pair();
  phone.train('w1', 1, { note: 'Felt strong' });
  web.train('w1', 1, { feedback: { chest: { pump: 'Good' } } });
  web.train('w2', 2);
  phone.sync();
  web.sync();
  phone.sync();
  for (const d of [phone, web]) {
    assert.deepEqual(ids(d.s.sessions), ['w2', 'w1'], 'newest first');
    const [, w1] = d.s.sessions;
    assert.deepEqual([w1.note, w1.feedback], ['Felt strong', { chest: { pump: 'Good' } }]);
  }
});

test('a workout under way ends here when it was finished elsewhere, unless this device has more of it', () => {
  const { server, phone, web } = pair();
  const sets = (n: number) => [{ name: 'Squat', sets: Array(n).fill({ parts: [] }) }];
  const active = (n: number) => ({ id: 'now', exercises: sets(n) }) as any;
  phone.set({ active: active(3) });
  web.train('now', 5, { exercises: sets(3) });
  web.sync();
  phone.sync();
  assert.equal(phone.s.active, null);
  const later = new Device(server);
  later.set({ active: active(4) });
  later.sync();
  assert.ok(later.s.active, 'its fourth set isn’t lost');
});

test('the larger count of steps stays, and only what is higher is sent', () => {
  const { phone, web } = pair();
  phone.walk('2026-12-27', 5000);
  phone.walk('2026-12-28', 100);
  web.walk('2026-12-28', 900);
  web.sync();
  phone.sync();
  web.sync();
  for (const d of [phone, web]) assert.deepEqual([d.s.steps, d.waiting], [{ '2026-12-27': 5000, '2026-12-28': 900 }, 0]);
});

test('something changed while its last version was on the way is sent too', () => {
  const { server, phone, web } = pair();
  phone.eat('2026-12-28', 'one');
  phone.change({ cm: 175 });
  const mail = phone.send();
  const news = server.ask(mail.letter);
  phone.eat('2026-12-28', 'two');
  phone.change({ cm: 176 });
  phone.take(mail, news);
  assert.equal(phone.waiting, 2);
  assert.ok(phone.sync() === 1, 'nothing is in its way');
  web.sync();
  assert.deepEqual([ids(web.s.food['2026-12-28']), web.s.profile.cm], [['one', 'two'], 176]);
});

test('nothing comes back when an answer got lost, though the server had saved it', () => {
  const { server, phone, web } = pair();
  phone.eat('2026-12-28', 'mistake');
  phone.note('Squat', 'Wrong');
  server.ask(phone.send().letter);
  phone.uneat('2026-12-28', 'mistake');
  phone.note('Squat', null);
  phone.eat('2026-12-28', 'right');
  assert.equal(phone.sync(), 2, 'the same again, then what changed since');
  // The same, but another device got to the server in between.
  phone.note('Bench', 'Wrong');
  phone.change({ cm: 190 });
  server.ask(phone.send().letter);
  web.sync();
  web.note('Plank', 'Longer');
  web.change({ cm: 191 });
  web.sync();
  phone.note('Bench', null);
  phone.sync();
  web.sync();
  for (const d of [phone, web]) assert.deepEqual([ids(d.s.food['2026-12-28']), d.s.exerciseNotes, d.s.profile.cm], [['right'], { Plank: 'Longer' }, 191]);
});

test('asking again after no answer only speaks for what was asked', () => {
  const { server, phone, web } = pair();
  // This request is lost on the way.
  phone.eat('2026-12-28', 'kept');
  phone.send();
  phone.eat('2026-12-20', 'rice');
  web.eat('2026-12-28', 'curd');
  web.uneat('2026-12-20', 'roti');
  web.sync();
  phone.sync();
  assert.deepEqual([ids(phone.s.food['2026-12-28']).sort(), ids(phone.s.food['2026-12-20'])], [['curd', 'kept'], ['rice']]);
  assert.equal(server.rows.get('day/2026-12-20')!.data.length, 1);
});

test('a long wait is sent in parts', () => {
  const { phone, web } = pair();
  for (let i = 0; i < 45; i++) phone.train(`many-${i}`, 100 + i);
  assert.equal(Object.keys(outgoing(phone.s).sessions).length, 20);
  assert.equal(phone.sync(), 3);
  web.sync();
  assert.equal(web.s.sessions.length, 46);
  // An id without a workout would otherwise be waiting for ever.
  phone.set({ pending: ['gone'] });
  phone.sync();
  assert.deepEqual(phone.s.pending, []);
});

test('whatever three devices do, and whenever they get through, they end up the same and nothing is lost', () => {
  let seed = 3333;
  const dice = (n: number) => ((seed = (seed * 48271) % 2147483647), seed % n);
  for (let run = 0; run < 300; run++) {
    const server = new Server();
    const devices = [new Device(server), new Device(server), new Device(server)];
    devices[0].weigh('2026-12-01', 80);
    for (const d of devices) d.sync();
    /** Requests that are still on their way back. */
    const flying: { d: Device; mail: Mail; news?: News }[] = [];
    // Things only one device ever touches have one right ending.
    const mine = new Map<string, unknown>();
    for (let step = 0; step < 60; step++) {
      const at = dice(3);
      const d = devices[at];
      const day = `2026-12-1${dice(3)}`;
      const own = `${at}-${dice(5)}`;
      const shared = `s-${dice(4)}`;
      switch (dice(14)) {
        case 0: d.eat(day, own, step); mine.set(`food/${day}/${own}`, step); break;
        case 1: d.uneat(day, own); mine.set(`food/${day}/${own}`, undefined); break;
        case 2: d.eat(day, shared, step); break;
        case 3: d.uneat(day, shared); break;
        case 4: d.routine(own, `t${step}`); mine.set(`routine/${own}`, `t${step}`); break;
        case 5: d.unroutine(own); mine.set(`routine/${own}`, undefined); break;
        case 6: d.routine(shared, `t${step}`); break;
        case 7: d.note(own, `n${step}`); mine.set(`note/${own}`, `n${step}`); break;
        case 8: d.note(own, null); mine.set(`note/${own}`, undefined); break;
        case 9: d.weigh(`2026-12-2${at}`, 70 + step / 10); mine.set(`weight/2026-12-2${at}`, 70 + step / 10); break;
        case 10: d.train(own, step + 1, { note: `w${step}` }); mine.set(`session/${own}`, `w${step}`); break;
        case 11: d.walk(day, step * 100 + 1); break;
        default: {
          const i = flying.findIndex((f) => f.d === d);
          // One request at a time from each device, as in the app.
          if (i < 0) {
            const mail = d.send();
            // Some requests never arrive.
            flying.push({ d, mail, news: dice(6) ? server.ask(mail.letter) : undefined });
          } else {
            const [{ mail, news }] = flying.splice(i, 1);
            // And some answers don't.
            if (news && dice(4)) d.take(mail, news);
          }
        }
      }
    }
    for (const { d, mail, news } of flying) if (news) d.take(mail, news);
    for (let i = 0; i < 2; i++) for (const d of devices) d.sync();
    const [a, b, c] = devices.map(({ s }) => ({ p: s.profile, r: s.routines, f: s.food, n: s.exerciseNotes, x: s.sessions, m: s.savedMeals, w: s.steps, g: s.foodGoals }));
    assert.ok(same(a, b) && same(b, c), `run ${run}: the devices differ`);
    for (const [key, want] of mine) {
      const [kind, id, entry] = key.split('/');
      const got = kind === 'food' ? a.f[id]?.find((e) => e.id === entry)?.count : kind === 'routine' ? a.r.find((r) => r.id === id)?.title
        : kind === 'note' ? a.n[id] : kind === 'weight' ? a.p.weights[id] : a.x.find((x) => x.id === id)?.note;
      assert.equal(got, want, `run ${run}: ${key}`);
    }
    for (const list of [a.r, a.x, ...Object.values(a.f)]) assert.equal(new Set(ids(list)).size, list.length, 'nothing twice');
    assert.equal(a.p.kg, a.p.weights[Object.keys(a.p.weights).sort().at(-1)!]);
    for (const d of devices) assert.deepEqual([d.waiting, d.s.base], [0, { docs: {}, days: {}, sessions: {} }]);
  }
});
