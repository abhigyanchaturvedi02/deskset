import { addDays, weekday } from "./table";

export interface Task {
  id: string;
  name: string;
  days: number;
  after: string[];
}
export interface Timed extends Task {
  start: number;
  end: number;
  /** Working days it can slip before the finish moves. */
  slack: number;
}
export interface Plan {
  tasks: Timed[];
  length: number;
}

/** The critical path method: forwards for the earliest dates, backwards for the slack. Null if tasks wait on each other in a loop. */
export function schedule(tasks: Task[]): Plan | null {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const needs = new Map(tasks.map((task) => [task.id, task.after.filter((id) => byId.has(id))]));
  const order: Task[] = [];
  const done = new Set<string>();
  while (order.length < tasks.length) {
    const ready = tasks.filter((task) => !done.has(task.id) && needs.get(task.id)!.every((id) => done.has(id)));
    if (!ready.length) return null;
    for (const task of ready) {
      done.add(task.id);
      order.push(task);
    }
  }
  const end = new Map<string, number>();
  const start = new Map<string, number>();
  for (const task of order) {
    const from = Math.max(0, ...needs.get(task.id)!.map((id) => end.get(id)!));
    start.set(task.id, from);
    end.set(task.id, from + task.days);
  }
  const length = Math.max(0, ...end.values());
  const latest = new Map<string, number>();
  for (const task of [...order].reverse()) {
    const followers = tasks.filter((other) => needs.get(other.id)!.includes(task.id));
    latest.set(task.id, Math.min(length, ...followers.map((other) => latest.get(other.id)! - other.days)));
  }
  return { length, tasks: tasks.map((task) => ({ ...task, start: start.get(task.id)!, end: end.get(task.id)!, slack: latest.get(task.id)! - end.get(task.id)! })) };
}

/** Would making `task` wait for `other` create a loop? */
export function loops(tasks: Task[], task: string, other: string): boolean {
  const seen = new Set<string>();
  const visit = (id: string): boolean => {
    if (id === task) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return (tasks.find((t) => t.id === id)?.after ?? []).some(visit);
  };
  return visit(other);
}

/** The date that is `days` working days after the first, skipping weekends. */
export function workday(from: string, days: number): string {
  let date = from;
  while ([0, 6].includes(weekday(date))) date = addDays(date, 1);
  for (let left = days; left > 0; ) {
    date = addDays(date, 1);
    if (![0, 6].includes(weekday(date))) left--;
  }
  return date;
}
