const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const AXIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const ZERO_TEXT = BRL.format(0);
const MINUS = "−";
const GROUPED = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/;
const PLAIN = /^\d+(,\d{1,2})?$/;

export type Tone = "profit" | "loss" | "neutral";

export function formatMoney(value: string): string {
  return BRL.format(value as `${number}`);
}

export function formatAxisMoney(value: number): string {
  return AXIS.format(value);
}

export function formatSigned(value: string): { text: string; tone: Tone } {
  const negative = value.startsWith("-");
  const text = formatMoney(negative ? value.slice(1) : value);

  if (text === ZERO_TEXT) {
    return { text, tone: "neutral" };
  }

  return negative ? { text: `${MINUS}${text}`, tone: "loss" } : { text: `+${text}`, tone: "profit" };
}

export function parseMoneyInput(text: string): string | null {
  const cleaned = text.replace(/R\$/g, "").replace(/\s/g, "");

  if (GROUPED.test(cleaned)) {
    return cleaned.replaceAll(".", "").replace(",", ".");
  }

  return PLAIN.test(cleaned) ? cleaned.replace(",", ".") : null;
}
