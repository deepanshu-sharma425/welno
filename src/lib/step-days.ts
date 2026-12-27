// Steps by day: joining what several phones counted, and the months on the steps page. Pure, so it can be tested in Node.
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
