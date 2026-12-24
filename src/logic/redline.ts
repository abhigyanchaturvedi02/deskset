export interface Part {
  kind: "same" | "gone" | "new";
  text: string;
}
const split = (text: string) => text.match(/\n|[^\S\n]+|[\p{L}\p{N}₹$€£%]+(?:[.,:/'’-][\p{L}\p{N}%]+)*|[^\s\p{L}\p{N}]/gu) ?? [];

/** The longest run of words the two versions share, with what was taken out and put in around it. */
export function compare(before: string, after: string): Part[] {
  const a = split(before);
  const b = split(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const parts: Part[] = [{ kind: "same", text: a.slice(0, start).join("") }, ...middle(a.slice(start, endA), b.slice(start, endB)), { kind: "same", text: a.slice(endA).join("") }];
  return tidy(parts);
}

const limit = 16_000_000;
function middle(a: string[], b: string[]): Part[] {
  if (!a.length || !b.length) return [{ kind: "gone", text: a.join("") }, { kind: "new", text: b.join("") }];
  if (a.length * b.length > limit) {
    // Too long to compare word by word in one go, so cut both at a paragraph they share.
    const cut = sharedLine(a, b);
    if (!cut) return [{ kind: "gone", text: a.join("") }, { kind: "new", text: b.join("") }];
    const [i, j] = cut;
    return [...middle(a.slice(0, i), b.slice(0, j)), ...middle(a.slice(i), b.slice(j))];
  }
  const width = b.length + 1;
  const best = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) best[i * width + j] = a[i] === b[j] ? best[(i + 1) * width + j + 1]! + 1 : Math.max(best[(i + 1) * width + j]!, best[i * width + j + 1]!);
  const parts: Part[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      parts.push({ kind: "same", text: a[i]! });
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && best[(i + 1) * width + j]! >= best[i * width + j + 1]!)) parts.push({ kind: "gone", text: a[i++]! });
    else parts.push({ kind: "new", text: b[j++]! });
  }
  return parts;
}

function sharedLine(a: string[], b: string[]): [number, number] | null {
  const lines = (words: string[]) => {
    const out = new Map<string, number[]>();
    let from = 0;
    words.forEach((word, i) => {
      if (word !== "\n") return;
      const text = words.slice(from, i).join("");
      if (text.trim()) out.set(text, [...(out.get(text) ?? []), from]);
      from = i + 1;
    });
    return out;
  };
  const other = lines(b);
  let found: [number, number] | null = null;
  for (const [text, at] of lines(a)) {
    const there = other.get(text);
    if (at.length !== 1 || there?.length !== 1 || (at[0] === 0 && there[0] === 0)) continue;
    if (!found || Math.abs(at[0]! - a.length / 2) < Math.abs(found[0] - a.length / 2)) found = [at[0]!, there[0]!];
  }
  return found;
}

/** Joins neighbours, and swallows single spaces left between two edits so changes read as phrases. */
function tidy(parts: Part[]): Part[] {
  const out: Part[] = [];
  let gone = "";
  let fresh = "";
  const flush = () => {
    if (gone) out.push({ kind: "gone", text: gone });
    if (fresh) out.push({ kind: "new", text: fresh });
    gone = fresh = "";
  };
  parts.forEach((part, i) => {
    if (!part.text) return;
    if (part.kind === "gone") gone += part.text;
    else if (part.kind === "new") fresh += part.text;
    else if (gone && fresh && /^ $/.test(part.text) && parts[i + 1] && parts[i + 1]!.kind !== "same") {
      gone += part.text;
      fresh += part.text;
    } else {
      flush();
      const last = out.at(-1);
      if (last?.kind === "same") last.text += part.text;
      else out.push({ kind: "same", text: part.text });
    }
  });
  flush();
  return out;
}

export interface Flag {
  kind: "Number" | "Obligation" | "Yes or no";
  before: string;
  after: string;
}
/** Small edits that change what a document means: figures, duties and negatives. */
export function flags(parts: Part[]): Flag[] {
  const found: Flag[] = [];
  parts.forEach((part, i) => {
    if (part.kind === "same") return;
    const pair = part.kind === "gone" && parts[i + 1]?.kind === "new" ? parts[i + 1]!.text : "";
    if (part.kind === "new" && parts[i - 1]?.kind === "gone") return;
    const [before, after] = part.kind === "gone" ? [part.text, pair] : ["", part.text];
    const set = (text: string, pattern: RegExp) => (text.toLowerCase().match(pattern) ?? []).sort().join(" ");
    const differs = (pattern: RegExp) => set(before, pattern) !== set(after, pattern);
    const kind = differs(/\d[\d,.]*/g) ? "Number" : differs(/\b(?:not|no|never|without|except|unless|cannot)\b|n[’']t\b/g) ? "Yes or no" : differs(/\b(?:shall|must|may|will|should|can)\b/g) ? "Obligation" : null;
    if (kind) found.push({ kind, before: before.trim(), after: after.trim() });
  });
  return found;
}
