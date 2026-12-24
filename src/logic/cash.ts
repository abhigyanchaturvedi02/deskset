import { addDays } from "./table";

export type Every = "once" | "week" | "fortnight" | "month";
export interface Flow {
  id: string;
  name: string;
  amount: number;
  out: boolean;
  every: Every;
  start: string;
}
export interface Week {
  start: string;
  came: number;
  went: number;
  end: number;
}

/** Every date a payment falls on up to `until`. Monthly payments on the 31st move to the last day of short months. */
export function datesOf(flow: Pick<Flow, "every" | "start">, until: string): string[] {
  if (flow.every === "once") return flow.start <= until ? [flow.start] : [];
  const dates: string[] = [];
  if (flow.every === "month") {
    const [y, m, d] = flow.start.split("-").map(Number) as [number, number, number];
    for (let i = 0; i < 240; i++) {
      const last = new Date(Date.UTC(y, m + i, 0)).getUTCDate();
      const date = new Date(Date.UTC(y, m - 1 + i, Math.min(d, last))).toISOString().slice(0, 10);
      if (date > until) break;
      dates.push(date);
    }
    return dates;
  }
  const step = flow.every === "week" ? 7 : 14;
  for (let date = flow.start; date <= until; date = addDays(date, step)) dates.push(date);
  return dates;
}

/** The bank balance at the end of each week, with money coming in `late` weeks after it's due. */
export function forecast(opening: number, flows: Flow[], from: string, weeks = 13, late = 0): Week[] {
  const until = addDays(from, weeks * 7 - 1);
  const out: Week[] = Array.from({ length: weeks }, (_, i) => ({ start: addDays(from, i * 7), came: 0, went: 0, end: 0 }));
  for (const flow of flows)
    for (const due of datesOf(flow, until)) {
      const date = flow.out ? due : addDays(due, late * 7);
      const index = Math.floor((Date.parse(date) - Date.parse(from)) / 604_800_000);
      const week = out[index];
      if (due < from || !week) continue;
      if (flow.out) week.went += flow.amount;
      else week.came += flow.amount;
    }
  let balance = opening;
  for (const week of out) week.end = balance += week.came - week.went;
  return out;
}

/** The most weeks late that income can run before the balance goes below zero. Null if it does even on time. */
export function canWait(opening: number, flows: Flow[], from: string, weeks = 13): number | null {
  let answer: number | null = null;
  for (let late = 0; late <= weeks; late++) {
    if (forecast(opening, flows, from, weeks, late).some((week) => week.end < 0)) break;
    answer = late;
  }
  return answer;
}
