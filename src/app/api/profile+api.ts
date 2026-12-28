import { db } from '@/server/db';
import { fail, ownerFrom, readJson } from '@/server/request';
import { isProfile } from '@/server/shapes';

export async function GET(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const rows = (await db()`select data from profiles where device = ${owner}`) as { data: unknown }[];
  return Response.json({ profile: rows[0]?.data ?? null });
}

export async function POST(request: Request) {
  const owner = await ownerFrom(request);
  if (!owner) return fail(401, 'Not logged in');
  const body = (await readJson(request, 30_000)) as { profile?: unknown } | null | undefined;
  const profile = body?.profile;
  if (!isProfile(profile)) return fail(400, 'Invalid profile');
  await db()`insert into profiles (device, data) values (${owner}, ${JSON.stringify(profile)}::jsonb)
    on conflict (device) do update set data = excluded.data, changed = now()`;
  return Response.json({ saved: true });
}
