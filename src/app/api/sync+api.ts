import { db } from '@/server/db';
import { fail, ownerFrom, readJson } from '@/server/request';
import { isDate, isExtras, isList, isMap, isProfile, isSession, isSteps, unique, type Steps } from '@/server/shapes';

/** Something that was changed on a phone, and what the server had when it was. */
type Change = { to: unknown; was?: unknown };
type Ask = {
  /** `at` from the last answer. 0 asks for everything. */
  since: number;
  docs: { [name in Name]?: Change };
  days: (Change & { day: string })[];
  sessions: Change[];
  steps: Steps[];
};

/** The things that are saved whole: where each is kept, and what fits. */
const documents = {
  profile: { table: 'profiles', fits: isProfile },
  extras: { table: 'extras', fits: isExtras },
  routines: { table: 'routines', fits: (x: unknown) => isList(x, 500) },
  foods: { table: 'custom_foods', fits: (x: unknown) => isList(x, 2000) },
  meals: { table: 'saved_meals', fits: (x: unknown) => isList(x, 1000) },
};
type Name = keyof typeof documents;
const names = Object.keys(documents) as Name[];

function isAsk(x: unknown): x is Ask {
  if (!isMap(x) || typeof x.since !== 'number' || !(x.since >= 0 && x.since < 4e12) || !isMap(x.docs)) return false;
  const { docs, days, sessions, steps } = x;
  return Object.entries(docs).every(([name, c]) => Object.hasOwn(documents, name) && isMap(c) && documents[name as Name].fits(c.to))
    && isList(days, 20) && days.every((d) => isMap(d) && isDate(d.day) && isList(d.to, 500)) && unique(days.map((d) => (d as Ask['days'][0]).day))
    && isList(sessions, 20) && sessions.every((s) => isMap(s) && isSession(s.to)) && unique(sessions.map((s) => (s as { to: { id: string } }).to.id))
    && isList(steps, 200) && steps.every(isSteps) && unique(steps.map((s) => (s as Steps).day));
}

/**
 * Keeps someone's devices in step. A phone sends what changed on it, each thing with how it was before, and gets back whatever changed
 * elsewhere since it last asked. A thing that someone changed elsewhere first isn't saved. The newer version comes back instead, and the
 * phone joins the two and sends that.
 */
export async function POST(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const ask = await readJson(request, 2_000_000);
  if (!isAsk(ask)) return fail(400, 'Invalid changes');
  const { since, docs, days, sessions, steps } = ask;
  const [dayList, sessionList, stepList] = [days, sessions, steps].map((list) => JSON.stringify(list));
  const sql = db();

  // Together in one transaction, where now() stays the same. That's how what was just saved is told apart from what changed elsewhere.
  const writes = [
    ...names.flatMap((name) => {
      const table = sql.unsafe(documents[name].table);
      const { to, was = null } = docs[name] ?? {};
      return docs[name] ? sql`insert into ${table} as old (device, data) values (${owner}, ${JSON.stringify(to)}::jsonb)
        on conflict (device) do update set data = excluded.data, changed = now() where old.data in (excluded.data, ${JSON.stringify(was)}::jsonb)` : [];
    }),
    ...(days.length ? [sql`
      with sent as (select (d->>'day')::date as day, d->'to' as data, d->'was' as was from jsonb_array_elements(${dayList}::jsonb) d)
      insert into food_days as old (device, day, data) select ${owner}, day, data from sent
      on conflict (device, day) do update set data = excluded.data, changed = now()
      where old.data in (excluded.data, (select was from sent where sent.day = old.day))`] : []),
    ...(sessions.length ? [sql`
      with sent as (select s->'to'->>'id' as id, s->'to' as data, s->'was' as was from jsonb_array_elements(${sessionList}::jsonb) s)
      insert into workouts as old (device, id, started_at, data) select ${owner}, id, to_timestamp((data->>'startedAt')::float8 / 1000), data from sent
      on conflict (device, id) do update set started_at = excluded.started_at, data = excluded.data, changed = now()
      where old.data in (excluded.data, (select was from sent where sent.id = old.id))`] : []),
    // A second phone may have seen only part of a day, so the larger count stays.
    ...(steps.length ? [sql`
      insert into step_days as old (device, day, steps)
      select ${owner}, (d->>'day')::date, (d->>'steps')::int from jsonb_array_elements(${stepList}::jsonb) d
      on conflict (device, day) do update set steps = excluded.steps, changed = now() where old.steps < excluded.steps`] : []),
  ];
  /** What is newer than the phone knows. Something it sent that wasn't saved is always in here. */
  const news = (sentToo: ReturnType<typeof sql>) => sql`device = ${owner} and changed <> now() and (changed > to_timestamp(${since}::float8 / 1000) or ${sentToo})`;
  const reads = [
    ...names.map((name) => sql`select data from ${sql.unsafe(documents[name].table)} where ${news(sql`${name in docs}::boolean`)}`),
    sql`select to_char(day, 'YYYY-MM-DD') as day, data as entries from food_days
      where ${news(sql`day in (select (d->>'day')::date from jsonb_array_elements(${dayList}::jsonb) d)`)} order by food_days.day desc limit 400`,
    sql`select data from workouts
      where ${news(sql`id in (select s->'to'->>'id' from jsonb_array_elements(${sessionList}::jsonb) s)`)} order by started_at desc limit 1000`,
    sql`select to_char(day, 'YYYY-MM-DD') as day, steps from step_days
      where ${news(sql`day in (select (d->>'day')::date from jsonb_array_elements(${stepList}::jsonb) d)`)} order by step_days.day desc limit 1100`,
    // A little early, for changes that were on their way in at this moment. Hearing of something twice does no harm.
    sql`select floor(extract(epoch from now()) * 1000)::float8 - 10000 as at`,
  ];
  const answers = (await sql.transaction([...writes, ...reads])).slice(writes.length) as Record<string, unknown>[][];
  const [foodDays, workouts, stepDays, [{ at }]] = answers.slice(names.length);
  return Response.json({
    at, docs: Object.fromEntries(names.flatMap((name, i) => (answers[i][0] ? [[name, answers[i][0].data]] : []))),
    days: foodDays, sessions: workouts.map((w) => w.data), steps: stepDays,
  });
}
