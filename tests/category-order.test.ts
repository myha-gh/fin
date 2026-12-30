import { test } from "node:test";
import assert from "node:assert/strict";
import { homeCategories, orderAllCategories } from "../apps/mobile/utils/category-order";

const category = (id: string, extra: { createdAt?: string; favoriteAt?: string } = {}) =>
  ({ id, name: id, color: "red", ...extra });
const expense = (categoryId: string, date: string) => ({ id: `${categoryId}-${date}`, amount: 1, date, categoryId });

const legacyA = category("legacyA");
const legacyB = category("legacyB");
const old = category("old", { createdAt: "2026-01-01T00:00:00.000Z" });
const fresh = category("fresh", { createdAt: "2026-06-01T00:00:00.000Z" });
const starLate = category("starLate", { createdAt: "2026-02-01T00:00:00.000Z", favoriteAt: "2026-09-01T00:00:00.000Z" });
const starEarly = category("starEarly", { createdAt: "2026-03-01T00:00:00.000Z", favoriteAt: "2026-08-01T00:00:00.000Z" });
const all = [fresh, starLate, legacyA, old, starEarly, legacyB];
const ids = (list: { id: string }[]) => list.map((item) => item.id);

test("all categories: starred by star date, then oldest first, legacy keeping stored order", () => {
  assert.deepEqual(ids(orderAllCategories(all)), ["starEarly", "starLate", "legacyA", "legacyB", "old", "fresh"]);
});

test("home grid: favourites, then most recently used, then unused oldest first", () => {
  const expenses = [expense("old", "2026-11-01"), expense("fresh", "2026-11-09"), expense("old", "14/10/2026")];
  assert.deepEqual(ids(homeCategories(all, expenses)),
    ["starEarly", "starLate", "fresh", "old", "legacyA", "legacyB"]);
  assert.deepEqual(ids(homeCategories(all, expenses, 3)), ["starEarly", "starLate", "fresh"]);
});
