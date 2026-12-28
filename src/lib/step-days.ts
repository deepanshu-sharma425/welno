// Steps by day: joining what several phones counted, the months on the steps page, and the daily target. Pure, so it can be tested in Node.
export type StepDays = Record<string, number>;

/** Adds what another place counted. A phone may have seen only part of a day, so the larger count wins. Days without steps are left out. */
export function mergeSteps(here: StepDays, there: StepDays): { days: StepDays; /** Days that are now higher than they were here. */ raised: string[] } {
  const raised = Object.keys(there).filter((d) => there[d] > (here[d] ?? 0));
  return { days: raised.length ? { ...here, ...Object.fromEntries(raised.map((d) => [d, there[d]])) } : here, raised };
}

export type StepDay = { day: string; at: number; steps: number };
export type StepMonth = { at: number; average: number; data: StepDay[] };
/** Every day with steps, newest first, grouped by month. */
export function stepMonths(days: StepDays): StepMonth[] {
  const months = new Map<string, StepDay[]>();
  for (const day of Object.keys(days).sort().reverse()) {
    const list = months.get(day.slice(0, 7)) ?? [];
    list.push({ day, at: new Date(`${day}T12:00`).getTime(), steps: days[day] });
    months.set(day.slice(0, 7), list);
  }
  return [...months.values()].map((data) => ({ at: data[0].at, average: Math.round(data.reduce((n, d) => n + d.steps, 0) / data.length), data }));
}

const [LOW, HIGH, MARK] = [100, 100_000, 100];
/** The dial for a daily target, with a mark for every hundred steps. Any number in between can be typed. */
export const targetDial = {
  low: LOW, high: HIGH, count: HIGH / MARK + 1,
  /** The target at a mark. The dial starts at 0, which is no target, so there it gives the lowest one. */
  at: (mark: number) => Math.max(LOW, mark * MARK),
  /** The mark nearest to a target. */
  mark: (steps: number) => Math.min(Math.max(Math.round(steps / MARK), 1), HIGH / MARK),
  /** What was typed, such as 8500 or 8,500. Null when it can't be a target. */
  read: (text: string) => {
    const typed = text.trim().replace(/^(\d{1,3})[,. ](\d{3})$/, '$1$2');
    const steps = /^\d+$/.test(typed) ? Number(typed) : 0;
    return steps >= LOW && steps <= HIGH ? steps : null;
  },
};
