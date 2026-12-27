import { db } from '@/server/db';
import { fail, ownerFrom, readJson } from '@/server/request';

type Day = { day: string; steps: number };
const isDay = (d: unknown): d is Day => {
  const { day, steps } = (d ?? {}) as Record<string, unknown>;
  return typeof day === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day)
    && Number.isInteger(steps) && (steps as number) > 0 && (steps as number) <= 200_000;
};

/** How many steps someone took on each day, newest first. */
export async function GET(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const days = (await db()`select to_char(day, 'YYYY-MM-DD') as day, steps from step_days where device = ${owner} order by step_days.day desc limit 1100`) as Day[];
  return Response.json({ days });
}

export async function POST(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const body = (await readJson(request, 20_000)) as { days?: unknown } | null | undefined;
  const days = body?.days;
  if (!Array.isArray(days) || days.length > 200 || !days.every(isDay)) return fail(400, 'Invalid days');
  if (new Set(days.map((d) => d.day)).size !== days.length) return fail(400, 'Duplicate days');
  // A second phone may have seen only part of a day, so the larger count stays.
  if (days.length) await db()`insert into step_days (device, day, steps)
    select ${owner}, (d->>'day')::date, (d->>'steps')::int from jsonb_array_elements(${JSON.stringify(days)}::jsonb) d
    on conflict (device, day) do update set steps = greatest(step_days.steps, excluded.steps)`;
  return Response.json({ saved: days.length });
}
