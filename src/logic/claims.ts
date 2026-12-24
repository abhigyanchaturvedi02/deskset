import { weekday } from "./table";

export const categories = ["Travel", "Meals", "Hotel", "Phone and internet", "Supplies", "Client gifts", "Other"] as const;
export type Category = (typeof categories)[number];
export interface Expense {
  id: string;
  date: string;
  category: Category;
  details: string;
  amount: number;
  receipt: boolean;
}
export type Limits = Partial<Record<Category, number>>;

/** Things a finance team is likely to send a claim back for. */
export function queries(expenses: Expense[], limits: Limits, receiptOver: number): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const say = (id: string, text: string) => out.set(id, [...(out.get(id) ?? []), text]);
  const perDay = new Map<string, number>();
  const seen = new Set<string>();
  for (const expense of expenses) {
    if (!expense.receipt && expense.amount > receiptOver) say(expense.id, "Needs a receipt");
    if (!expense.details.trim()) say(expense.id, "Say what it was for");
    const twin = `${expense.date}|${expense.amount}|${expense.category}`;
    if (seen.has(twin)) say(expense.id, "Looks like a repeat");
    seen.add(twin);
    const key = `${expense.date}|${expense.category}`;
    const spent = (perDay.get(key) ?? 0) + expense.amount;
    perDay.set(key, spent);
    const limit = limits[expense.category];
    if (limit && spent > limit) say(expense.id, "Over the daily limit");
    if (expense.category === "Meals" && [0, 6].includes(weekday(expense.date))) say(expense.id, "Weekend meal, add a reason");
  }
  return out;
}

export function byCategory(expenses: Expense[]): { category: Category; amount: number }[] {
  return categories
    .map((category) => ({ category, amount: expenses.filter((e) => e.category === category).reduce((sum, e) => sum + e.amount, 0) }))
    .filter((row) => row.amount > 0);
}
