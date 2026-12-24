// Reading and writing pasted tables, amounts and dates. Every tool that takes a spreadsheet uses these.

export type Row = string[];

/** Parses CSV, semicolon or tab-separated text, including quoted cells with line breaks inside. */
export function parseTable(text: string): Row[] {
  const source = text.replace(/^\uFEFF/, "");
  const first = source.split(/\r?\n/, 1)[0] ?? "";
  const mark = ["\t", ";", ","].map((c) => ({ c, n: first.split(c).length })).sort((a, b) => b.n - a.n)[0]!;
  const split = mark.n > 1 ? mark.c : ",";
  const rows: Row[] = [];
  let row: Row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') cell += source[++i];
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === split) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  const kept = rows.filter((r) => r.some((value) => value.trim()));
  const width = Math.max(0, ...kept.map((r) => r.length));
  return kept.map((r) => [...r, ...Array<string>(width - r.length).fill("")]);
}

export function writeTable(rows: (string | number)[][]): string {
  return rows
    .map((row) =>
      row
        .map((value) => {
          // Text starting with = + @ or a non-number after - would run as a formula in a spreadsheet.
          const text = typeof value === "string" && /^([=+@\t]|-(?![\d.]))/.test(value) ? `'${value}` : String(value);
          return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
        })
        .join(","),
    )
    .join("\n");
}

/** "₹1,20,000.50", "(500)" and "250 Dr" as whole paise, or null when it isn't an amount. */
export function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  const found = /^\(?\s*([-−+])?\s*(?:₹|rs\.?|inr|\$|€|£)?\s*([-−+])?(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(dr|cr)?\.?\s*\)?$/i.exec(trimmed);
  if (!found) return null;
  const value = Math.round(Number(found[3]!.replaceAll(",", "")) * 100);
  const negative = trimmed.startsWith("(") || [found[1], found[2]].some((s) => s === "-" || s === "−") || found[4]?.toLowerCase() === "dr";
  return negative ? -value : value;
}

const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const iso = (y: number, m: number, d: number) => {
  const day = new Date(Date.UTC(y, m - 1, d));
  return day.getUTCFullYear() === y && day.getUTCMonth() === m - 1 && day.getUTCDate() === d ? day.toISOString().slice(0, 10) : null;
};
const fullYear = (text: string) => (text.length === 2 ? 2000 + Number(text) : Number(text));

/** Reads dates the Indian way, day first. 03/04/2026 is 3 April. */
export function parseDate(text: string): string | null {
  const t = text.trim().toLowerCase();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[t ].*)?$/.exec(t);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(t);
  if (m) return iso(fullYear(m[3]!), Number(m[2]), Number(m[1])) ?? iso(fullYear(m[3]!), Number(m[1]), Number(m[2]));
  m = /^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3})[a-z]*\.?,?[\s-]+(\d{4}|\d{2})$/.exec(t);
  if (m && months.includes(m[2]!)) return iso(fullYear(m[3]!), months.indexOf(m[2]!) + 1, Number(m[1]));
  m = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(t);
  if (m && months.includes(m[1]!)) return iso(Number(m[3]), months.indexOf(m[1]!) + 1, Number(m[2]));
  return null;
}

export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
export const dayGap = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
export const weekday = (date: string) => new Date(date).getUTCDay();
export const today = () => new Date().toLocaleDateString("en-CA");
export const sayDate = (date: string, style: "short" | "long" = "short") =>
  new Date(date).toLocaleDateString("en-GB", { weekday: style === "long" ? "long" : "short", day: "numeric", month: style === "long" ? "long" : "short", ...(style === "long" ? { year: "numeric" } : {}), timeZone: "UTC" });
/** "1 Jan", without the weekday. */
export const sayDay = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const rupees = (paise: number) =>
  `${paise < 0 ? "−" : ""}₹${(Math.abs(paise) / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
