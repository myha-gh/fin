import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAnalyticsSummary, parseExpenseDate } from "../apps/mobile/utils/analytics-summary";
import { startOfWeek } from "../apps/mobile/utils/analytics-period";

const now = new Date(2026, 9, 14);
const week = startOfWeek(now);
const month = new Date(2026, 9, 1);
const expenses = [
  { id: "a", amount: 10, date: "14/10/2026", categoryId: "food" },
  { id: "b", amount: 20, date: "2026-10-12", categoryId: "food" },
  { id: "c", amount: 5, date: "2026-09-20", categoryId: "travel" },
  { id: "d", amount: 30, date: "2026-10-13", categoryId: "food" },
];

test("analytics groups week, month and all time by category", () => {
  assert.equal(parseExpenseDate("14/10/2026").getDate(), 14);
  const weekly = buildAnalyticsSummary(expenses, "week", week, month, now);
  assert.equal(weekly.count, 3);
  assert.equal(weekly.total, 60);
  assert.deepEqual(weekly.breakdown, [["food", 60]]);
  assert.equal(weekly.trend.at(-1)?.amount, 60);

  const monthly = buildAnalyticsSummary(expenses, "month", week, month, now);
  assert.equal(monthly.total, 60);
  assert.equal(monthly.trend.at(-2)?.amount, 5);
  const allTime = buildAnalyticsSummary(expenses, "all", week, month, now);
  assert.equal(allTime.total, 65);
  assert.deepEqual(allTime.breakdown, [["food", 60], ["travel", 5]]);
});
