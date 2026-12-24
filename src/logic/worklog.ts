import { addDays, sayDate, weekday } from "./table";

export interface Entry {
  id: string;
  date: string;
  project: string;
  text: string;
  hours: number;
  win: boolean;
  blocked: boolean;
}

/** Reads one typed line: "Website: launched the new form 3h #win". */
export function readEntry(line: string): Omit<Entry, "id" | "date"> | null {
  let text = line.trim();
  const win = /(^|\s)#win\b/i.test(text);
  const blocked = /(^|\s)#blocked\b/i.test(text);
  text = text.replace(/(^|\s)#(win|blocked)\b/gi, " ");
  let hours = 0;
  text = text.replace(/(?:^|\s)(\d+(?:\.\d+)?)\s?(h|hrs?|hours?|m|mins?|minutes?)(?=\s|[.,]|$)/i, (_, n: string, unit: string) => {
    hours = unit.toLowerCase().startsWith("h") ? Number(n) : Number(n) / 60;
    return " ";
  });
  const named = /^([^:]{1,40}):\s+(.+)$/.exec(text.trim());
  const body = (named ? named[2]! : text).replace(/\s+/g, " ").trim();
  if (!body) return null;
  return { project: named ? named[1]!.trim() : "General", text: body[0]!.toUpperCase() + body.slice(1), hours: Math.round(hours * 100) / 100, win, blocked };
}

export const weekOf = (date: string) => addDays(date, -((weekday(date) + 6) % 7));

export function between(entries: Entry[], from: string, to: string): Entry[] {
  return entries.filter((entry) => entry.date >= from && entry.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

export function report(entries: Entry[], from: string, to: string): string {
  const own = between(entries, from, to);
  if (!own.length) return "";
  const day = (date: string) => sayDate(date, "long").replace(/^\w+,? /, "");
  const out = [`${day(from)} to ${day(to)}`];
  const list = (title: string, items: Entry[]) => {
    if (items.length) out.push("", title, ...items.map((entry) => `- ${entry.text}${entry.project === "General" ? "" : ` (${entry.project})`}`));
  };
  list("Highlights", own.filter((entry) => entry.win));
  const rest = own.filter((entry) => !entry.win && !entry.blocked);
  for (const [project, items] of Map.groupBy(rest, (entry) => entry.project)) out.push("", project, ...items.map((entry) => `- ${entry.text}`));
  list("Blocked", own.filter((entry) => entry.blocked));
  const time = hoursBy(own);
  if (time.length) out.push("", `Time: ${time.map(({ project, hours }) => `${project} ${hours}h`).join(", ")}`);
  return out.join("\n");
}

export function hoursBy(entries: Entry[]): { project: string; hours: number }[] {
  return [...Map.groupBy(entries, (entry) => entry.project)]
    .map(([project, items]) => ({ project, hours: Math.round(items.reduce((sum, entry) => sum + entry.hours, 0) * 10) / 10 }))
    .filter((row) => row.hours > 0)
    .sort((a, b) => b.hours - a.hours);
}
