import { addDays, parseDate, weekday } from "./table";

export interface Action {
  task: string;
  owner: string;
  due: string | null;
}
export interface Minutes {
  decisions: string[];
  actions: Action[];
  questions: string[];
  notes: string[];
}
const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** "Friday", "tomorrow", "end of month" or "14 January", worked out from the meeting's date. */
export function dueDate(phrase: string, meeting: string): string | null {
  const text = phrase.toLowerCase().replace(/^(the|this)\s+/, "").trim();
  if (text === "today" || text === "eod" || text === "end of day") return meeting;
  if (text === "tomorrow") return addDays(meeting, 1);
  if (/^(eow|end of (the )?week)$/.test(text)) return addDays(meeting, (5 - weekday(meeting) + 7) % 7);
  if (/^(eom|end of (the )?month|month[- ]end)$/.test(text)) return new Date(Date.UTC(Number(meeting.slice(0, 4)), Number(meeting.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const day = /^(next\s+)?([a-z]+)$/.exec(text);
  const index = day ? days.findIndex((name) => day[2]!.length >= 3 && name.startsWith(day[2]!)) : -1;
  if (index >= 0) {
    const ahead = (index - weekday(meeting) + 7) % 7 || 7;
    // "Next Friday" means the one in next week, not the first one to come round.
    const monday = addDays(meeting, 7 - ((weekday(meeting) + 6) % 7));
    return day![1] ? addDays(monday, (index + 6) % 7) : addDays(meeting, ahead);
  }
  if (text === "next week") return addDays(meeting, 7 - ((weekday(meeting) + 6) % 7) + 4);
  const short = /^(\d{1,2})(?:st|nd|rd|th)?(?:\s+of)?\s+([a-z]{3})[a-z]*$/.exec(text) ?? /^([a-z]{3})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?$/.exec(text);
  if (short) {
    const [d, m] = /^\d/.test(short[1]!) ? [short[1]!, short[2]!] : [short[2]!, short[1]!];
    if (!months.includes(m)) return null;
    const year = Number(meeting.slice(0, 4));
    const date = parseDate(`${d} ${m} ${year}`);
    return date && date < meeting ? parseDate(`${d} ${m} ${year + 1}`) : date;
  }
  return parseDate(text);
}

const when = "(?:today|tomorrow|eod|eow|eom|end of (?:the )?(?:day|week|month)|month[- ]end|next week|(?:next |this )?(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*|\\d{1,2}(?:st|nd|rd|th)?(?: of)? [a-z]{3,9}(?: \\d{4})?|[a-z]{3,9} \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2})";
const duePattern = new RegExp(`[,(]?\\s*\\b(?:by|before|due|until|on)\\s+(${when})\\b\\)?`, "i");
const bullet = /^\s*(?:[-*•–]|\d+[.)])?\s*(?:\[[ x]?\]\s*)?/i;
const marked = /^(?:action(?: item)?s?|todo|to do|ai|task)\s*[:-]\s*/i;
const notNames = new Set("we they it this that these those everyone team nobody he she you i there what who when need needs plan next the budget meeting".split(" "));

export function readMinutes(text: string, meeting: string): Minutes {
  const out: Minutes = { decisions: [], actions: [], questions: [], notes: [] };
  let section: keyof Minutes | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const box = /^\s*(?:[-*•]\s*)?\[[ x]?\]/i.test(raw);
    const line = raw.replace(bullet, "").trim();
    if (!line) continue;
    const heading = /^(decisions?|actions?(?: items?)?|to-?dos?|questions?|notes|discussion)\s*:?$/i.exec(line);
    if (heading) {
      const word = heading[1]!.toLowerCase();
      section = word.startsWith("d") && word !== "discussion" ? "decisions" : /^(a|t)/.test(word) ? "actions" : word.startsWith("q") ? "questions" : "notes";
      continue;
    }
    const decision = /^(?:decision|decided|agreed)\s*[:-]?\s*(?:that\s+|to\s+(?=\w))?(.+)$/i.exec(line);
    if (decision && section !== "actions") {
      out.decisions.push(sentence(decision[1]!));
      continue;
    }
    const isMarked = marked.test(line);
    const action = readAction(line.replace(marked, ""), meeting);
    if (action.owner || isMarked || box || section === "actions") {
      out.actions.push(action);
      continue;
    }
    if (line.endsWith("?")) out.questions.push(line);
    else if (section === "decisions" || section === "questions") out[section].push(sentence(line));
    else out.notes.push(line);
  }
  return out;
}

function readAction(line: string, meeting: string): Action {
  let owner = "";
  let task = line;
  const at = /^@([\p{L}][\p{L}.'-]*(?:\s\p{Lu}[\p{L}.'-]*)?)[\s:,-]+(?:to\s+|will\s+)?(.+)$/u.exec(line);
  const named = /^(\p{Lu}[\p{L}.'-]*(?:(?:\s+(?:and|&)\s+|\s)\p{Lu}[\p{L}.'-]*){0,2})\s*(?::|[-–]\s|\s(?:to|will|needs to|should|must)\s)\s*(.+)$/u.exec(line);
  const end = /^(.+?)\s*[([]\s*(?:owner:\s*)?@?(\p{Lu}[\p{L}.'-]*(?:\s\p{Lu}[\p{L}.'-]*)?)\s*[)\]]$/u.exec(line);
  if (at) [owner, task] = [at[1]!, at[2]!];
  else if (named && !notNames.has(named[1]!.split(/\s/)[0]!.toLowerCase())) [owner, task] = [named[1]!, named[2]!];
  else if (end) [task, owner] = [end[1]!, end[2]!];
  const due = duePattern.exec(task);
  const date = due ? dueDate(due[1]!, meeting) : null;
  if (due && date) task = task.replace(due[0], "").trim();
  return { owner, task: sentence(task), due: date };
}
const sentence = (text: string) => {
  const t = text.trim().replace(/[.,;\s]+$/, "");
  return t ? t[0]!.toUpperCase() + t.slice(1) : t;
};
