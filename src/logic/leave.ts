import { addDays, weekday } from "./table";

export interface Break {
  start: string;
  end: string;
  days: number;
  leave: string[];
}

/**
 * Spends up to `budget` leave days between two dates to get the most days inside breaks of four or more,
 * at least two weeks apart and with a slight preference for longer ones.
 * Works backwards through the calendar, so it compares every combination and not just the obvious ones.
 */
export function planLeave(from: string, to: string, budget: number, holidays: Set<string>, weekend: number[], longest = 12, apart = 14): Break[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  const off = dates.map((date) => holidays.has(date) || weekend.includes(weekday(date)));
  const n = dates.length;
  type Cell = { score: number; take: Break | null; next: number; left: number };
  const best: Cell[][] = Array.from({ length: n + 2 }, () => Array.from({ length: budget + 1 }, () => ({ score: 0, take: null, next: -1, left: 0 })));
  for (let i = n - 1; i >= 0; i--)
    for (let b = 0; b <= budget; b++) {
      let cell: Cell = { score: best[i + 1]![b]!.score, take: null, next: i + 1, left: b };
      // A break can't start in the middle of days that are already off.
      if (i === 0 || !off[i - 1]) {
        const leave: string[] = [];
        for (let j = i; j < n && j - i < longest; j++) {
          if (!off[j]) leave.push(dates[j]!);
          if (leave.length > b) break;
          const days = j - i + 1;
          if (days < 4 || (j + 1 < n && off[j + 1])) continue;
          // A tiny cost per leave day avoids wasting any.
          const next = Math.min(j + 1 + apart, n);
          const score = days + (days - 4) * 0.25 - leave.length * 0.01 + best[next]![b - leave.length]!.score;
          if (score >= cell.score - 1e-9) cell = { score, take: { start: dates[i]!, end: dates[j]!, days, leave: [...leave] }, next, left: b - leave.length };
        }
      }
      best[i]![b] = cell;
    }
  const plan: Break[] = [];
  for (let i = 0, b = budget; i < n; ) {
    const cell = best[i]![b]!;
    if (cell.take) plan.push(cell.take);
    [i, b] = [cell.next, cell.left];
  }
  return plan;
}
