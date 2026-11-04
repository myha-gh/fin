// Tiny calculator for amount inputs: numbers with + - * / (× ÷ accepted), usual precedence.
// Comma is treated as a decimal separator. No parentheses.

const OPERATORS = "+-*/×÷";

export function isOperator(char: string): boolean {
  return OPERATORS.includes(char);
}

export function hasOperator(text: string): boolean {
  // A leading minus alone doesn't make it an expression.
  return [...text.trim().replace(/^-/, "")].some(isOperator);
}

/** Characters allowed while typing; also caps decimals per number. */
export function isValidExpressionInput(text: string, fractionDigits: number): boolean {
  if (!/^[\d.,+\-*/×÷\s]*$/.test(text)) return false;
  const numberPattern = new RegExp(`^\\d*(?:[.,]\\d{0,${fractionDigits}})?$`);
  return text.split(/[+\-*/×÷]/).every((part) => numberPattern.test(part.trim()));
}

/**
 * Evaluates the expression. A trailing operator (still typing) is ignored.
 * Returns NaN for anything malformed or for division by zero.
 */
export function evaluateExpression(input: string): number {
  const text = input.replace(/\s+/g, "").replace(/,/g, ".").replace(/×/g, "*").replace(/÷/g, "/")
    .replace(/[+\-*/]+$/, "");
  if (text === "") return NaN;

  const tokens = text.match(/\d*\.?\d+|\d+\.|[+\-*/]/g);
  if (!tokens || tokens.join("") !== text) return NaN;

  let i = 0;
  const readNumber = (): number => {
    let sign = 1;
    while (tokens[i] === "-" || tokens[i] === "+") {
      if (tokens[i] === "-") sign = -sign;
      i++;
    }
    const token = tokens[i++];
    if (token === undefined || isOperator(token)) return NaN;
    return sign * Number(token);
  };
  const readTerm = (): number => {
    let value = readNumber();
    while (tokens[i] === "*" || tokens[i] === "/") {
      const op = tokens[i++];
      const right = readNumber();
      value = op === "*" ? value * right : right === 0 ? NaN : value / right;
    }
    return value;
  };

  let value = readTerm();
  while (tokens[i] === "+" || tokens[i] === "-") {
    const op = tokens[i++];
    const right = readTerm();
    value = op === "+" ? value + right : value - right;
  }
  return i === tokens.length ? value : NaN;
}

/** Evaluates and rounds to the currency's fraction digits. */
export function evaluateAmount(input: string, fractionDigits: number): number {
  const value = evaluateExpression(input);
  if (!Number.isFinite(value)) return NaN;
  const factor = 10 ** fractionDigits;
  return Math.round(value * factor) / factor;
}
