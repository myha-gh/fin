import assert from "node:assert/strict";
import test from "node:test";
import { findAmounts, groupRows, parseReceipt } from "../apps/mobile/utils/receipt-parser";

const now = new Date(2026, 10, 4, 18);
const rows = (text: string) => text.trim().split("\n").map((line) => ({ text: line }));

test("German supermarket receipt picks SUMME over cash given and change", () => {
  const draft = parseReceipt(rows(`
    REWE Markt GmbH
    Musterstraße 12, 10115 Berlin
    BANANEN          1,29 B
    VOLLMILCH 3,5%   1,19 B
    BROT             2,49 B
    ------------------------
    SUMME   EUR      4,97
    Gegeben BAR     10,00
    Rückgeld EUR     5,03
    MwSt 7%  4,64  0,33
    04.11.2026 17:42  Bon-Nr. 1234
  `), now);
  assert.equal(draft.amount, 4.97);
  assert.equal(draft.merchant, "REWE Markt GmbH");
  assert.equal(draft.confidence, "high");
  const date = new Date(draft.date!);
  assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()], [2026, 10, 4, 17, 42]);
});

test("ML Kit column split is regrouped by bounding box", () => {
  const lines = [
    { text: "Café Luna", top: 0, bottom: 20, left: 0 },
    { text: "Zu zahlen", top: 200, bottom: 220, left: 0 },
    { text: "Cappuccino", top: 100, bottom: 120, left: 0 },
    { text: "€ 12,40", top: 202, bottom: 221, left: 300 },
    { text: "3,80", top: 101, bottom: 119, left: 300 },
  ];
  assert.deepEqual(groupRows(lines), ["Café Luna", "Cappuccino  3,80", "Zu zahlen  € 12,40"]);
  const draft = parseReceipt(lines, now);
  assert.equal(draft.amount, 12.4);
});

test("subtotal and tax are ignored; total wrapped onto the next row is found", () => {
  const draft = parseReceipt(rows(`
    Corner Deli
    Subtotal   18,00 €
    Tax         1,53 €
    TOTAL
    19,53 €
    11/03/2026 09:15
  `), now);
  assert.equal(draft.amount, 19.53);
  assert.equal(draft.confidence, "medium");
  // Day first: 11 March.
  assert.deepEqual([new Date(draft.date!).getDate(), new Date(draft.date!).getMonth()], [11, 2]);
});

test("receipts in another currency give no amount", () => {
  const draft = parseReceipt(rows("Corner Deli\nSubtotal $18.00\nTOTAL $19.53"), now);
  assert.equal(draft.amount, undefined);
  assert.equal(draft.confidence, "low");
  assert.equal(parseReceipt(rows("Migros\nTOTAL CHF 12.40"), now).amount, undefined);
});

test("EUR on the total row wins over a foreign marker elsewhere", () => {
  assert.equal(parseReceipt(rows("Shop\nPayPal $ accepted\nSUMME EUR 4,97"), now).amount, 4.97);
});

test("amount formats and dates are not mistaken for prices", () => {
  assert.deepEqual(findAmounts("1.234,56 and 1,234.56 and 7.50"), [1234.56, 1234.56, 7.5]);
  assert.deepEqual(findAmounts("04.11.2026 17:42"), []);
});

test("unlabelled receipt falls back to the largest price with low confidence", () => {
  const draft = parseReceipt(rows("Kiosk\nWasser 1,50\nChips 2,20"), now);
  assert.equal(draft.amount, 2.2);
  assert.equal(draft.confidence, "low");
  assert.equal(draft.date, undefined);
});
