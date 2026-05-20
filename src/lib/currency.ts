// Currency rendering. Amounts are stored in INR; `fxRate` converts INR → display.
// Stored amount × fxRate = display amount in `currency`.

const SYMBOL: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AED: "AED ",
  SGD: "S$",
};

export function money(amountInr: number, currency = "INR", fxRate = 1): string {
  const display = amountInr * (fxRate || 1);
  const sym = SYMBOL[currency] ?? `${currency} `;
  const rounded =
    currency === "INR"
      ? Math.round(display).toLocaleString("en-IN")
      : display.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  return `${sym}${rounded}`;
}

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD"] as const;
