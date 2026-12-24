/** "1-3, 5, 8-" as page numbers starting from 0, in the order written. Returns a message when it can't be read. */
export function readPages(text: string, count: number): number[] | string {
  if (!text.trim()) return Array.from({ length: count }, (_, i) => i);
  const out: number[] = [];
  for (const part of text.split(",").map((piece) => piece.trim()).filter(Boolean)) {
    const found = /^(\d+)?\s*(-)?\s*(\d+)?$/.exec(part);
    if (!found || (!found[1] && !found[3])) return `“${part}” isn't a page range. Try 1-3, 5.`;
    const from = Number(found[1] ?? 1);
    const to = found[2] ? Number(found[3] ?? count) : from;
    if (Math.max(from, to) > count || Math.min(from, to) < 1) return `This file has ${count} ${count === 1 ? "page" : "pages"}, so “${part}” doesn't fit.`;
    const step = from <= to ? 1 : -1;
    for (let page = from; page !== to + step; page += step) out.push(page - 1);
  }
  return out;
}
