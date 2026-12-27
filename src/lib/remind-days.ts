// When to remind someone to train. Pure, so it can be tested in Node.
const DAYS_AHEAD = 28;

/** The next four weeks of reminders. `days` count from 0 for Monday and `at` is minutes after midnight. Today is left out once they have trained. */
export function reminderTimes({ days, at }: { days: number[]; at: number }, trainedToday: boolean, now: Date): Date[] {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Math.floor(at / 60), at % 60))
    .filter((t, i) => days.includes((t.getDay() + 6) % 7) && t > now && !(i === 0 && trainedToday));
}
