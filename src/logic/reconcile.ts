import { dayGap, parseAmount, parseDate, type Row } from "./table";

export interface Entry {
  row: number;
  date: string | null;
  amount: number;
  text: string;
}
export interface Columns {
  date: number;
  amount: number;
  text: number;
}

/** Guesses which column is which from what's in them. */
export function guessColumns(rows: Row[]): Columns {
  const body = rows.slice(1, 40);
  const width = rows[0]?.length ?? 0;
  const share = (col: number, test: (cell: string) => boolean) => {
    const filled = body.map((row) => row[col] ?? "").filter((cell) => cell.trim());
    return filled.length ? filled.filter(test).length / filled.length : 0;
  };
  const best = (score: (col: number) => number, not: number[] = []) => {
    let winner = -1;
    let top = 0.3;
    for (let col = 0; col < width; col++) if (!not.includes(col) && score(col) > top) [winner, top] = [col, score(col)];
    return winner;
  };
  const date = best((col) => share(col, (cell) => parseDate(cell) !== null));
  const named = (col: number) => (/amount|value|total/i.test(rows[0]?.[col] ?? "") ? 0.5 : /balance|no\.?$|number|qty/i.test(rows[0]?.[col] ?? "") ? -0.6 : 0);
  const amount = best((col) => share(col, (cell) => parseAmount(cell) !== null) + named(col), [date]);
  const text = best((col) => share(col, (cell) => /[a-z]{3}/i.test(cell)) + (/desc|narr|detail|particular|name|party/i.test(rows[0]?.[col] ?? "") ? 0.5 : 0), [date, amount]);
  return { date, amount, text };
}

export function readEntries(rows: Row[], columns: Columns): { entries: Entry[]; skipped: number } {
  const entries: Entry[] = [];
  let skipped = 0;
  rows.slice(1).forEach((row, i) => {
    const amount = parseAmount(row[columns.amount] ?? "");
    if (amount === null || amount === 0) skipped++;
    else entries.push({ row: i + 2, date: parseDate(row[columns.date] ?? ""), amount, text: (row[columns.text] ?? "").trim() });
  });
  return { entries, skipped };
}

const tokens = (text: string) => new Set(text.toLowerCase().match(/[a-z]{3,}|\d{3,}/g) ?? []);
function likeness(a: string, b: string): number {
  const left = tokens(a);
  const right = tokens(b);
  const shared = [...left].filter((word) => right.has(word)).length;
  return shared / Math.max(1, Math.min(left.size, right.size));
}

export interface Match {
  a: Entry[];
  b: Entry[];
}
export interface Result {
  matched: Match[];
  onlyA: Entry[];
  onlyB: Entry[];
}

/**
 * Pairs equal amounts within `days` of each other, nearest date first and most similar wording next.
 * What's left is tried again as one entry on one side covering two or three on the other.
 */
export function reconcile(a: Entry[], b: Entry[], days: number, ignoreSign = false): Result {
  const size = (entry: Entry) => (ignoreSign ? Math.abs(entry.amount) : entry.amount);
  const gap = (x: Entry, y: Entry) => (x.date && y.date ? Math.abs(dayGap(x.date, y.date)) : 0);
  const usedA = new Set<Entry>();
  const usedB = new Set<Entry>();
  const matched: Match[] = [];
  const byAmount = Map.groupBy(b, size);
  const pairs = a.flatMap((x) => (byAmount.get(size(x)) ?? []).map((y) => ({ x, y, gap: gap(x, y), like: likeness(x.text, y.text) })));
  pairs.sort((p, q) => p.gap - q.gap || q.like - p.like);
  for (const { x, y, gap } of pairs) {
    if (gap > days || usedA.has(x) || usedB.has(y)) continue;
    usedA.add(x);
    usedB.add(y);
    matched.push({ a: [x], b: [y] });
  }
  const combine = (singles: Entry[], usedSingles: Set<Entry>, many: Entry[], usedMany: Set<Entry>, flip: boolean) => {
    for (const one of singles) {
      if (usedSingles.has(one)) continue;
      const near = many.filter((entry) => !usedMany.has(entry) && gap(one, entry) <= days && Math.sign(size(entry)) === Math.sign(size(one)) && Math.abs(size(entry)) < Math.abs(size(one))).slice(0, 60);
      const group = sumTo(near, size(one), size);
      if (!group) continue;
      usedSingles.add(one);
      group.forEach((entry) => usedMany.add(entry));
      matched.push(flip ? { a: group, b: [one] } : { a: [one], b: group });
    }
  };
  combine(a, usedA, b, usedB, false);
  combine(b, usedB, a, usedA, true);
  return { matched, onlyA: a.filter((entry) => !usedA.has(entry)), onlyB: b.filter((entry) => !usedB.has(entry)) };
}

/** Finds two or three entries that add up to the target, but only if there's exactly one way to do it. */
function sumTo(entries: Entry[], target: number, size: (entry: Entry) => number): Entry[] | null {
  const found: Entry[][] = [];
  for (let i = 0; i < entries.length; i++)
    for (let j = i + 1; j < entries.length; j++) {
      const two = size(entries[i]!) + size(entries[j]!);
      if (two === target) found.push([entries[i]!, entries[j]!]);
      for (let k = j + 1; k < entries.length; k++) if (two + size(entries[k]!) === target) found.push([entries[i]!, entries[j]!, entries[k]!]);
      if (found.length > 1) return null;
    }
  return found[0] ?? null;
}
