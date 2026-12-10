const NUMBER = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ZERO_BODY = NUMBER.format(0);
const MINUS = "−";

type Tone = "profit" | "loss" | "neutral";

export function formatPercent(value: string): { text: string; tone: Tone } {
  const negative = value.startsWith("-");
  const body = NUMBER.format(Number(negative ? value.slice(1) : value));
  const text = `${body}%`;

  if (body === ZERO_BODY) {
    return { text, tone: "neutral" };
  }

  return negative ? { text: `${MINUS}${text}`, tone: "loss" } : { text, tone: "profit" };
}
