import { db } from '@/server/db';
import { fail, ownerFrom, readJson } from '@/server/request';

/** Exercise notes, own exercises, measurements and the programme someone follows, kept together because they are small and change rarely. */
export async function GET(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const rows = (await db()`select data from extras where device = ${owner}`) as { data: unknown }[];
  return Response.json({ extras: rows[0]?.data ?? null });
}

const isMap = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x);

export async function POST(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const body = (await readJson(request, 300_000)) as { extras?: Record<string, unknown> } | null | undefined;
  const { exerciseNotes, ownExercises, measures, program } = body?.extras ?? {};
  const fine = isMap(exerciseNotes) && isMap(measures) && Array.isArray(ownExercises) && ownExercises.length <= 300 && (program === null || isMap(program));
  if (!fine) return fail(400, 'Invalid extras');
  await db()`insert into extras (device, data) values (${owner}, ${JSON.stringify({ exerciseNotes, ownExercises, measures, program })}::jsonb)
    on conflict (device) do update set data = excluded.data`;
  return Response.json({ saved: true });
}
