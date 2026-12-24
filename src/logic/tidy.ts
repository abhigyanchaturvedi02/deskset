import { parseAmount, parseDate, type Row } from "./table";

export type Kind = "text" | "amount" | "date" | "email";
export interface Options {
  spaces: boolean;
  blanks: boolean;
  repeats: boolean;
  dates: boolean;
  amounts: boolean;
  emails: boolean;
  names: boolean;
}
export const everything: Options = { spaces: true, blanks: true, repeats: true, dates: true, amounts: true, emails: true, names: false };

const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

/** What a column holds, if at least four in five of its filled cells agree. */
export function kindOf(rows: Row[], col: number): Kind {
  const cells = rows.slice(1).map((row) => row[col]!.trim()).filter(Boolean);
  const most = (test: (cell: string) => boolean) => cells.length > 0 && cells.filter(test).length >= cells.length * 0.8;
  if (most(isEmail)) return "email";
  if (most((cell) => parseDate(cell) !== null)) return "date";
  // Phone numbers, codes and IDs look like numbers. Only treat a column as money if it's written like money.
  const heading = rows[0]?.[col] ?? "";
  const coded = /phone|mobile|\bid\b|code|pin|no\.?$|number|account/i.test(heading) || cells.some((cell) => /^0\d/.test(cell)) || cells.every((cell) => /^\d{9,}$/.test(cell));
  return !coded && most((cell) => parseAmount(cell) !== null) ? "amount" : "text";
}

const plain = (paise: number) => (paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100));
const nameCase = (text: string) => text.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());

export interface Tidied {
  rows: Row[];
  changed: boolean[][];
  counts: { cells: number; blanks: number; repeats: number };
  /** Cells in a date or amount column that couldn't be read, so a person should look. */
  odd: { row: number; col: number; text: string }[];
}

export function tidy(rows: Row[], options: Options): Tidied {
  const kinds = (rows[0] ?? []).map((_, col) => kindOf(rows, col));
  const out: Row[] = [];
  const changed: boolean[][] = [];
  const odd: Tidied["odd"] = [];
  const seen = new Set<string>();
  const counts = { cells: 0, blanks: 0, repeats: 0 };
  rows.forEach((row, index) => {
    const fixed = row.map((cell, col) => {
      let text = options.spaces ? cell.replace(/[\s\u00A0\u200B]+/g, " ").trim() : cell;
      if (index === 0 || !text.trim()) return text;
      const kind = kinds[col]!;
      if (kind === "date" && options.dates) text = parseDate(text) ?? text;
      if (kind === "amount" && options.amounts) {
        const amount = parseAmount(text);
        if (amount !== null) text = plain(amount);
      }
      if (kind === "email" && options.emails) text = text.toLowerCase();
      if (kind === "text" && options.names && /\bname\b/i.test(rows[0]![col]!)) text = nameCase(text);
      return text;
    });
    if (index > 0 && options.blanks && fixed.every((cell) => !cell.trim())) return void counts.blanks++;
    const key = JSON.stringify(fixed.map((cell) => cell.toLowerCase()));
    if (index > 0 && options.repeats && seen.has(key)) return void counts.repeats++;
    seen.add(key);
    fixed.forEach((cell, col) => {
      const kind = kinds[col]!;
      if (index > 0 && cell.trim() && ((kind === "date" && parseDate(cell) === null) || (kind === "amount" && parseAmount(cell) === null) || (kind === "email" && !isEmail(cell)))) odd.push({ row: out.length, col, text: cell });
    });
    out.push(fixed);
    changed.push(fixed.map((cell, col) => cell !== row[col]));
  });
  counts.cells = changed.flat().filter(Boolean).length;
  return { rows: out, changed, counts, odd };
}
