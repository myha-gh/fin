import type { Category, Expense } from "../types/entities";
import { parseExpenseDate } from "./analytics-summary";

/** Category tiles on the home grid; the sixteenth slot is always "New". */
export const HOME_CATEGORY_SLOTS = 15;

// Missing timestamps (categories saved before these fields existed) sort as
// oldest; Array.prototype.sort is stable, so they keep their stored order.
const byTimestamp = (key: "createdAt" | "favoriteAt") =>
  (a: Category, b: Category) => (a[key] ?? "").localeCompare(b[key] ?? "");

/** Starred first (oldest star first), then the rest oldest first. */
export function orderAllCategories(categories: Category[]): Category[] {
  const favourites = categories.filter((category) => category.favoriteAt).sort(byTimestamp("favoriteAt"));
  const rest = categories.filter((category) => !category.favoriteAt).sort(byTimestamp("createdAt"));
  return [...favourites, ...rest];
}

/**
 * Starred first (oldest star first), then the most recently used, then any
 * still-unused categories oldest first, so a new user's grid is not empty.
 */
export function homeCategories(categories: Category[], expenses: Expense[], slots = HOME_CATEGORY_SLOTS): Category[] {
  const lastUsed = new Map<string, number>();
  for (const expense of expenses) {
    const time = parseExpenseDate(expense.date).getTime();
    if (Number.isFinite(time) && time > (lastUsed.get(expense.categoryId) ?? -Infinity)) {
      lastUsed.set(expense.categoryId, time);
    }
  }
  const ordered = orderAllCategories(categories);
  const favourites = ordered.filter((category) => category.favoriteAt);
  const recent = ordered.filter((category) => !category.favoriteAt && lastUsed.has(category.id))
    .sort((a, b) => lastUsed.get(b.id)! - lastUsed.get(a.id)!);
  const unused = ordered.filter((category) => !category.favoriteAt && !lastUsed.has(category.id));
  return [...favourites, ...recent, ...unused].slice(0, slots);
}
