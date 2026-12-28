import { db } from '@/server/db';
import { ownerFrom, fail, readJson } from '@/server/request';
import { isSession, unique } from '@/server/shapes';

export async function GET(request: Request) {
  const device = await ownerFrom(request);
  if (!device) return fail(401, 'Not logged in');
  const [workouts, routines] = (await Promise.all([
    db()`select data from workouts where device = ${device} order by started_at desc limit 1000`,
    db()`select data from routines where device = ${device}`,
  ])) as { data: unknown }[][];
  return Response.json({ sessions: workouts.map((r) => r.data), routines: routines[0]?.data ?? [] });
}

export async function POST(request: Request) {
  const device = await ownerFrom(request);
  if (!device) return fail(401, 'Not logged in');
  const body = (await readJson(request, 500_000)) as { sessions?: unknown; routines?: unknown } | null | undefined;
  const sessions = body?.sessions;
  if (!Array.isArray(sessions) || sessions.length > 20 || !sessions.every(isSession)) return fail(400, 'Invalid workouts');
  if (!unique(sessions.map((s) => s.id))) return fail(400, 'Duplicate workouts');

  const routines = body?.routines;
  if (!Array.isArray(routines) || routines.length > 100) return fail(400, 'Invalid routines');

  await Promise.all([
    // Sent along with every workout, so mostly nothing about them changed.
    db()`insert into routines as old (device, data) values (${device}, ${JSON.stringify(routines)}::jsonb)
      on conflict (device) do update set data = excluded.data, changed = now() where old.data <> excluded.data`,
    sessions.length > 0 && db()`
    insert into workouts (device, id, started_at, data)
    select ${device}, s->>'id', to_timestamp((s->>'startedAt')::float8 / 1000), s
    from jsonb_array_elements(${JSON.stringify(sessions)}::jsonb) s
    on conflict (device, id) do update set started_at = excluded.started_at, data = excluded.data, changed = now()
  `,
  ]);
  return Response.json({ saved: sessions.length });
}
