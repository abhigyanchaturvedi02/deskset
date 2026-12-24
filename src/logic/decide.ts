export interface Choice {
  options: { id: string; name: string }[];
  criteria: { id: string; name: string; weight: number }[];
  /** Marks out of 10, by "option|criterion". */
  marks: Record<string, number>;
}
export const mark = (choice: Choice, option: string, criterion: string) => choice.marks[`${option}|${criterion}`] ?? 5;

export function rank(choice: Choice): { id: string; name: string; score: number }[] {
  const all = choice.criteria.reduce((sum, criterion) => sum + criterion.weight, 0) || 1;
  return choice.options
    .map((option) => ({ ...option, score: choice.criteria.reduce((sum, c) => sum + c.weight * mark(choice, option.id, c.id), 0) / all }))
    .sort((a, b) => b.score - a.score);
}

export interface Flip {
  criterion: string;
  from: number;
  to: number;
  winner: string;
}
/** For each criterion, the nearest weight from 0 to 10 that would change the winner. Closest calls come first. */
export function flips(choice: Choice): Flip[] {
  const [first, ...others] = rank(choice);
  if (!first || !others.length) return [];
  const found: Flip[] = [];
  for (const criterion of choice.criteria) {
    let nearest: Flip | null = null;
    for (const other of others) {
      const lead = choice.criteria.reduce((sum, c) => sum + c.weight * (mark(choice, first.id, c.id) - mark(choice, other.id, c.id)), 0);
      const edge = mark(choice, first.id, criterion.id) - mark(choice, other.id, criterion.id);
      if (edge === 0) continue;
      const exact = criterion.weight - lead / edge;
      // Weights move in whole steps, so go just past the point where the two are level.
      const to = edge > 0 ? Math.ceil(exact) - 1 : Math.floor(exact) + 1;
      if (to < 0 || to > 10 || to === criterion.weight) continue;
      if (!nearest || Math.abs(to - criterion.weight) < Math.abs(nearest.to - criterion.weight)) nearest = { criterion: criterion.name, from: criterion.weight, to, winner: other.name };
    }
    if (nearest) found.push(nearest);
  }
  return found.sort((a, b) => Math.abs(a.to - a.from) - Math.abs(b.to - b.from));
}
