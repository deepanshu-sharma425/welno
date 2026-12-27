import { auth } from '@/server/auth';
import { db } from '@/server/db';
import { spend } from '@/server/limits';
import { fail, readJson } from '@/server/request';

/** Deletes the logged-in account and everything in it, at once and for good. Someone with a password has to give it. */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
  if (!session) return fail(401, 'Not logged in');
  const { id } = session.user;
  const owner = `user:${id}`;
  const body = (await readJson(request, 2000)) as { sure?: unknown; password?: unknown } | null | undefined;
  if (body?.sure !== true) return fail(400, 'Not confirmed');

  const sql = db();
  const [password] = (await sql`select 1 from account where "userId" = ${id} and "providerId" = 'credential'`) as unknown[];
  if (password) {
    if (typeof body.password !== 'string' || !body.password) return fail(403, 'Password needed');
    if (!(await spend(owner, 'password'))) return fail(429, 'Too many tries');
    const right = await auth.api.verifyPassword({ body: { password: body.password }, headers: request.headers }).then((r) => r.status, () => false);
    if (!right) return fail(403, 'Wrong password');
  }
  // All or nothing, so nobody is left with half an account.
  await sql.transaction([
    sql`delete from workouts where device = ${owner}`, sql`delete from sets where device = ${owner}`,
    sql`delete from routines where device = ${owner}`, sql`delete from food_days where device = ${owner}`,
    sql`delete from custom_foods where device = ${owner}`, sql`delete from saved_meals where device = ${owner}`,
    sql`delete from profiles where device = ${owner}`, sql`delete from extras where device = ${owner}`,
    sql`delete from step_days where device = ${owner}`,
    sql`delete from coach_usage where device = ${owner} or starts_with(device, ${`${owner}:`})`,
    sql`delete from verification where value = ${id}`,
    sql`delete from session where "userId" = ${id}`, sql`delete from account where "userId" = ${id}`, sql`delete from "user" where id = ${id}`,
  ]);
  return Response.json({ deleted: true });
}
