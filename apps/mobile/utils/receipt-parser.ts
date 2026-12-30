/**
 * Turns on-device OCR output into an expense draft. Pure and synchronous so it
 * can be unit-tested without a device; nothing here leaves the phone.
 */
export interface OcrLine {
  text: string;
  top?: number | null;
  bottom?: number | null;
  left?: number | null;
}

export type ReceiptConfidence = "high" | "medium" | "low";

export interface ReceiptDraft {
  /** EUR only: absent when no total was found or the receipt is in another currency. */
  amount?: number;
  /** ISO timestamp, only when a plausible date was printed on the receipt. */
  date?: string;
  merchant?: string;
  /** The receipt row the amount was taken from, shown to the user for checking. */
  totalRow?: string;
  confidence: ReceiptConfidence;
}

// Ordered strongest first: an explicit "to pay" beats a generic "total".
const TOTAL_KEYWORDS: [RegExp, number][] = [
  [/zu zahlen|amount due|balance due|grand total|to pay|do zap[lł]aty|[aà] payer|te betalen|gesamtbetrag/, 3],
  [/\btotal\b|\bsumme\b|\bgesamt\b|\bsuma\b|\brazem\b|\btotale\b|\btotaal\b|\bimporte\b|\bmontant\b/, 2],
  [/\bbetrag\b|\bsum\b|\beur\b.*\bkarte\b/, 1],
];
const EXCLUDE = /sub\s?total|zwischen|netto|\bnet\b|mwst|\bust\b|\bvat\b|\btax\b|steuer|r[uü]ckgeld|\bchange\b|gegeben|\bcash\b|\bbar\b|\btip\b|trinkgeld|rabatt|discount|pfand|ptu|\bvat\b/;
const MERCHANT_NOISE = /rechnung|kassenbon|\bbon\b|receipt|beleg|\btel\b|telefon|www\.|https?:|@|str\.|stra[sß]e|ust-?id|st\.?-?nr|steuer|uid|\bnip\b|filiale|willkommen|welcome/;
const DATE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/;
const TIME = /\b([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\b/;
// Many EUR receipts print no symbol, so a receipt counts as EUR unless one of
// these foreign markers appears and no EUR marker does.
const EUR = /€|\beur\b|\beuro\b/;
const FOREIGN_CURRENCIES: RegExp[] = [
  /\bchf\b|\bfr\.\s/,
  /£|\bgbp\b/,
  /z[lł]\b|\bpln\b/,
  /k[cč]\b|\bczk\b/,
  /₴|\buah\b|\bгрн/,
  /\$|\busd\b/,
];

/** Groups OCR lines that sit on the same printed row (ML Kit splits label and price columns). */
export function groupRows(lines: OcrLine[]): string[] {
  const boxed = lines.every((line) => line.top != null && line.bottom != null);
  if (!boxed) return lines.map((line) => line.text.trim()).filter(Boolean);
  const sorted = [...lines].sort((a, b) => center(a) - center(b));
  const rows: OcrLine[][] = [];
  for (const line of sorted) {
    const row = rows[rows.length - 1];
    const height = Math.max(1, line.bottom! - line.top!);
    if (row && Math.abs(center(row[0]) - center(line)) < height * 0.6) row.push(line);
    else rows.push([line]);
  }
  return rows.map((row) => row.sort((a, b) => (a.left ?? 0) - (b.left ?? 0)).map((l) => l.text.trim()).join("  ").trim())
    .filter(Boolean);
}

function center(line: OcrLine) {
  return (line.top! + line.bottom!) / 2;
}

/** Amounts with exactly two decimals, in either 1.234,56 or 1,234.56 style. */
export function findAmounts(text: string): number[] {
  const cleaned = text.replace(new RegExp(DATE.source, "g"), " ").replace(new RegExp(TIME.source, "g"), " ");
  const amounts: number[] = [];
  const pattern = /(^|[^\d.,])(-?\d{1,3}(?:[.,' ]\d{3})+[.,]\d{2}|-?\d+[.,]\d{2})(?![\d])/g;
  for (const match of cleaned.matchAll(pattern)) {
    const raw = match[2].replace(/[' ]/g, "");
    const decimal = raw.slice(-3, -2);
    const value = Number(raw.slice(0, -3).replace(/[.,]/g, "") + "." + raw.slice(-2));
    if (decimal && Number.isFinite(value) && value > 0) amounts.push(value);
  }
  return amounts;
}

function findDate(rows: string[], now: Date): string | undefined {
  for (const row of rows) {
    const match = row.match(DATE);
    if (!match) continue;
    let year: number, month: number, day: number;
    if (match[1]) [year, month, day] = [+match[1], +match[2], +match[3]];
    else {
      year = match[6].length === 2 ? 2000 + +match[6] : +match[6];
      [month, day] = [+match[5], +match[4]];
    }
    const time = row.match(TIME);
    const date = new Date(year, month - 1, day, time ? +time[1] : 12, time ? +time[2] : 0, time?.[3] ? +time[3] : 0);
    const valid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
    const age = now.getTime() - date.getTime();
    if (valid && age > -36e5 * 24 && age < 36e5 * 24 * 366 * 2) return date.toISOString();
  }
  return undefined;
}

function findMerchant(rows: string[]): string | undefined {
  for (const row of rows.slice(0, 5)) {
    const lower = row.toLowerCase();
    const letters = row.replace(/[^\p{L}]/gu, "").length;
    if (letters >= 3 && letters >= row.replace(/\s/g, "").length * 0.6 && !MERCHANT_NOISE.test(lower) && !DATE.test(row)) {
      return row.replace(/\s{2,}/g, " ").slice(0, 60);
    }
  }
  return undefined;
}

function isEur(text: string): boolean {
  const lower = text.toLowerCase();
  return EUR.test(lower) || !FOREIGN_CURRENCIES.some((pattern) => pattern.test(lower));
}

export function parseReceipt(lines: OcrLine[], now = new Date()): ReceiptDraft {
  const rows = groupRows(lines);
  let best: { amount: number; row: string; score: number } | undefined;

  rows.forEach((row, index) => {
    const lower = row.toLowerCase();
    if (EXCLUDE.test(lower)) return;
    const weight = TOTAL_KEYWORDS.find(([pattern]) => pattern.test(lower))?.[1];
    if (!weight) return;
    let amounts = findAmounts(row);
    let score = weight * 10;
    let source = row;
    // Label on one row, price wrapped onto the next.
    if (!amounts.length && rows[index + 1] && !EXCLUDE.test(rows[index + 1].toLowerCase())) {
      amounts = findAmounts(rows[index + 1]);
      source = `${row}  ${rows[index + 1]}`;
      score -= 5;
    }
    if (!amounts.length) return;
    const amount = Math.max(...amounts);
    if (!best || score > best.score || (score === best.score && amount > best.amount)) {
      best = { amount, row: source, score };
    }
  });

  let confidence: ReceiptConfidence = best ? (best.score >= 20 ? "high" : "medium") : "low";
  if (!best) {
    // Fallback: largest price that isn't cash handed over or change.
    const candidates = rows.filter((row) => !EXCLUDE.test(row.toLowerCase()))
      .flatMap((row) => findAmounts(row).map((amount) => ({ amount, row, score: 0 })));
    best = candidates.sort((a, b) => b.amount - a.amount)[0];
  }

  const all = rows.join("\n");
  // The total row decides when it names a currency; otherwise the whole receipt does.
  const totalCurrencyKnown = !!best && (EUR.test(best.row.toLowerCase()) || !isEur(best.row));
  const eur = best ? (totalCurrencyKnown ? isEur(best.row) : isEur(all)) : true;
  if (!best || !eur) confidence = "low";
  return {
    amount: eur ? best?.amount : undefined,
    date: findDate(rows, now),
    merchant: findMerchant(rows),
    totalRow: best?.row,
    confidence,
  };
}
