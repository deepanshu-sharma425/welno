import { db } from '@/server/db';
import { fail, ownerFrom, readJson } from '@/server/request';
import { isExtras } from '@/server/shapes';

/** Exercise notes, own exercises, measurements and the programme someone follows, kept together because they are small and change rarely. */
export async function GET(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const rows = (await db()`select data from extras where device = ${owner}`) as { data: unknown }[];
  return Response.json({ extras: rows[0]?.data ?? null });
}

export async function POST(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const body = (await readJson(request, 300_000)) as { extras?: unknown } | null | undefined;
  const extras = body?.extras;
  if (!isExtras(extras)) return fail(400, 'Invalid extras');
  await db()`insert into extras (device, data) values (${owner}, ${JSON.stringify(extras)}::jsonb)
    on conflict (device) do update set data = excluded.data, changed = now()`;
  return Response.json({ saved: true });
}
