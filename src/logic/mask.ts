export interface Found {
  start: number;
  end: number;
  kind: string;
  text: string;
}
const digits = (text: string) => text.replace(/\D/g, "");

/** The check used on card numbers. */
export function luhn(text: string): boolean {
  let sum = 0;
  [...digits(text)].reverse().forEach((d, i) => {
    const n = Number(d) * (i % 2 ? 2 : 1);
    sum += n > 9 ? n - 9 : n;
  });
  return sum % 10 === 0;
}
const times = ["0123456789", "1234067895", "2340178956", "3401289567", "4012395678", "5987604321", "6598710432", "7659821043", "8765932104", "9876543210"];
const turn = ["0123456789", "1576283094", "5803796142", "8916043527", "9453126870", "4286573901", "2793806415", "7046913258"];
/** The Verhoeff check used on Aadhaar numbers. */
export function verhoeff(text: string): boolean {
  let c = 0;
  [...digits(text)].reverse().forEach((d, i) => (c = Number(times[c]![Number(turn[i % 8]![Number(d)])])));
  return c === 0;
}

const checks: { kind: string; pattern: RegExp; real?: (text: string) => boolean }[] = [
  { kind: "EMAIL", pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi },
  { kind: "UPI", pattern: /\b[\w.-]{2,}@[a-z][a-z0-9]{2,}\b/gi },
  { kind: "GSTIN", pattern: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g },
  { kind: "PAN", pattern: /\b[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]\b/g },
  { kind: "IFSC", pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { kind: "CARD", pattern: /\b(?:\d[ -]?){12,18}\d\b/g, real: luhn },
  { kind: "AADHAAR", pattern: /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g, real: verhoeff },
  { kind: "PHONE", pattern: /(?<![\d.])(?:\+?91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?!\d)|\+\d{1,3}[ -]?(?:\d[ -]?){7,11}\d(?!\d)/g },
  { kind: "ACCOUNT", pattern: /(?<=\b(?:a\/c|acc(?:ount|t)?)\.?\s*(?:no|number|num)?\.?\s*[:#-]?\s*)\d{9,18}\b/gi },
  { kind: "IP", pattern: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
];

export function find(text: string, names: string[] = []): Found[] {
  const found: Found[] = [];
  const free = (start: number, end: number) => found.every((other) => end <= other.start || start >= other.end);
  const take = (kind: string, pattern: RegExp, real?: (text: string) => boolean) => {
    for (const m of text.matchAll(pattern)) {
      const end = m.index + m[0].length;
      if (m[0] && free(m.index, end) && (!real || real(m[0]))) found.push({ start: m.index, end, kind, text: m[0] });
    }
  };
  for (const { kind, pattern, real } of checks) take(kind, pattern, real);
  for (const name of names.map((n) => n.trim()).filter((n) => n.length > 1).sort((a, b) => b.length - a.length))
    take("NAME", new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu"));
  return found.sort((a, b) => a.start - b.start);
}

export interface Masked {
  text: string;
  key: [label: string, original: string][];
}
/** Swaps each detail for a label. The same detail always gets the same label, so the text still makes sense. */
export function mask(text: string, found: Found[]): Masked {
  const labels = new Map<string, string>();
  const originals: [string, string][] = [];
  const counts = new Map<string, number>();
  let out = "";
  let at = 0;
  for (const item of found) {
    const id = `${item.kind}|${item.kind === "NAME" || item.kind === "EMAIL" ? item.text.toLowerCase() : item.text.replace(/[ -]/g, "")}`;
    let label = labels.get(id);
    if (!label) {
      const n = (counts.get(item.kind) ?? 0) + 1;
      counts.set(item.kind, n);
      label = `[${item.kind} ${n}]`;
      labels.set(id, label);
      originals.push([label, item.text]);
    }
    out += text.slice(at, item.start) + label;
    at = item.end;
  }
  return { text: out + text.slice(at), key: originals };
}
export const unmask = (text: string, key: Masked["key"]) => key.reduce((all, [label, original]) => all.replaceAll(label, original), text);
