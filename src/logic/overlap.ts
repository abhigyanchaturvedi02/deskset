export interface Person {
  id: string;
  name: string;
  zone: string;
  start: number;
  end: number;
}
/** Minutes ahead of UTC in a time zone at a given moment, so summer time is always right. */
export function offset(zone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at);
  const n = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  return Math.round((Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - Math.floor(at.getTime() / 60_000) * 60_000) / 60_000);
}

export interface Local {
  /** Minutes since that person's midnight. */
  minute: number;
  /** -1, 0 or 1 compared with the date in the first person's zone. */
  day: number;
}
export interface Slot {
  at: number;
  locals: Local[];
  /** Total minutes outside working hours, across everyone. */
  strain: number;
}

const wrap = (minutes: number) => ((minutes % 1440) + 1440) % 1440;
function outside(minute: number, length: number, { start, end }: Person): number {
  const miss = (m: number) => (m >= start && m < end ? 0 : Math.min(wrap(start - m), wrap(m - end) + 15));
  let total = 0;
  for (let m = 0; m < length; m += 15) total += miss(wrap(minute + m));
  return total;
}

/** Every half hour of the date in the first person's zone, with everyone's local time. */
export function slots(people: Person[], date: string, length: number): Slot[] {
  const first = people[0];
  if (!first) return [];
  const midnight = Date.parse(`${date}T00:00:00Z`);
  const guess = midnight - offset(first.zone, new Date(midnight)) * 60_000;
  const start = midnight - offset(first.zone, new Date(guess)) * 60_000;
  return Array.from({ length: 48 }, (_, i) => {
    const at = start + i * 1_800_000;
    const locals = people.map((person) => {
      const minutes = Math.round((at - midnight) / 60_000) + offset(person.zone, new Date(at));
      return { minute: wrap(minutes), day: Math.floor(minutes / 1440) };
    });
    return { at, locals, strain: people.reduce((sum, person, p) => sum + outside(locals[p]!.minute, length, person), 0) };
  });
}

/** The three easiest times, at least an hour apart. */
export function best(all: Slot[]): Slot[] {
  const picked: Slot[] = [];
  for (const slot of [...all].sort((a, b) => a.strain - b.strain || a.at - b.at)) {
    if (picked.every((other) => Math.abs(other.at - slot.at) >= 3_600_000)) picked.push(slot);
    if (picked.length === 3) break;
  }
  return picked;
}

export const clock = (minute: number) => {
  const h = Math.floor(minute / 60);
  return `${h % 12 || 12}${minute % 60 ? `:${String(minute % 60).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};
