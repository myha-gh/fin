import { test } from "node:test";
import assert from "node:assert/strict";
import { formatAmount } from "../apps/mobile/utils/money";

test("amounts always show two decimals", () => {
  assert.equal(formatAmount(12.5), "12.50");
  assert.equal(formatAmount(12.345), "12.35");
  assert.equal(formatAmount(0), "0.00");
});
