import { db } from '@/server/db';
import { fail, ownerFrom, readJson } from '@/server/request';
import { isSteps, unique, type Steps } from '@/server/shapes';

/** How many steps someone took on each day, newest first. */
export async function GET(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const days = (await db()`select to_char(day, 'YYYY-MM-DD') as day, steps from step_days where device = ${owner} order by step_days.day desc limit 1100`) as Steps[];
  return Response.json({ days });
}

export async function POST(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const body = (await readJson(request, 20_000)) as { days?: unknown } | null | undefined;
  const days = body?.days;
  if (!Array.isArray(days) || days.length > 200 || !days.every(isSteps)) return fail(400, 'Invalid days');
  if (!unique(days.map((d) => d.day))) return fail(400, 'Duplicate days');
  // A second phone may have seen only part of a day, so the larger count stays.
  if (days.length) await db()`insert into step_days as old (device, day, steps)
    select ${owner}, (d->>'day')::date, (d->>'steps')::int from jsonb_array_elements(${JSON.stringify(days)}::jsonb) d
    on conflict (device, day) do update set steps = excluded.steps, changed = now() where old.steps < excluded.steps`;
  return Response.json({ saved: days.length });
}
