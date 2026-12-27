import { db } from './db';

/**
 * What the app may ask of Groq in a day, by one person and by everyone. Groq's free plan allows 100 requests a day for each
 * model, and each of these starts on a different one, so together they stay free.
 */
const limits = {
  note: { person: 20, everyone: 100 },
  chat: { person: 15, everyone: 90 },
  photo: { person: 10, everyone: 95 },
  voice: { person: 15, everyone: 95 },
  /** Guesses at a password, for someone deleting their account. Nothing to do with Groq. */
  password: { person: 10, everyone: 100_000 },
} as const;

/** Counts one use. False when this person, or everyone together, has had enough for today. */
export async function spend(owner: string, kind: keyof typeof limits): Promise<boolean> {
  const { person, everyone } = limits[kind];
  // Notes came first, and are counted without a name.
  const tag = kind === 'note' ? '' : `:${kind}`;
  // Someone over their own limit doesn't use up what is left for the others.
  const [used] = (await db()`
    with mine as (
      insert into coach_usage (device) values (${owner + tag})
      on conflict (device, day) do update set requests = coach_usage.requests + 1 returning requests
    ), everyone as (
      insert into coach_usage (device) select ${`*${tag}`} from mine where requests <= ${person}
      on conflict (device, day) do update set requests = coach_usage.requests + 1 returning requests
    )
    select (select requests from mine) as mine, (select requests from everyone) as everyone`) as { mine: number; everyone: number | null }[];
  return used.mine <= person && (used.everyone ?? 0) <= everyone;
}
