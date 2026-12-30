export const AMOUNT_FRACTION_DIGITS = 2;

export function formatAmount(amount: number): string {
  return amount.toFixed(AMOUNT_FRACTION_DIGITS);
}
