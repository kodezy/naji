const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const AXIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const ZERO_TEXT = BRL.format(0);
const MINUS = "−";
const GROUPED = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/;
const PLAIN = /^\d+(,\d{1,2})?$/;
const ENGLISH = /^\d+\.\d{1,2}$/;

type Tone = "profit" | "loss" | "neutral";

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

  if (ENGLISH.test(cleaned)) {
    return cleaned;
  }

  return PLAIN.test(cleaned) ? cleaned.replace(",", ".") : null;
}

export function maskMoneyInput(text: string, source: "type" | "paste"): string {
  return source === "paste" ? maskMoneyPaste(text) : maskMoneyTyping(text);
}

function maskMoneyTyping(text: string): string {
  const digits = text.replace(/\D/g, "");

  if (digits === "") {
    return "";
  }

  const cents = BigInt(digits);
  const whole = cents / 100n;
  const fraction = cents % 100n;

  return formatMoney(`${whole}.${fraction.toString().padStart(2, "0")}`);
}

function maskMoneyPaste(text: string): string {
  const parsed = parseMoneyInput(text);

  if (parsed === null) {
    return "";
  }

  return formatMoney(Number(parsed).toFixed(2));
}

export function sumMoney(values: string[]): string {
  const cents = values.reduce((total, value) => total + toCents(value), 0n);
  const sign = cents < 0n ? "-" : "";
  const digits = (cents < 0n ? -cents : cents).toString().padStart(3, "0");

  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

function toCents(value: string): bigint {
  const negative = value.startsWith("-");
  const [whole = "0", fraction = ""] = value.replace("-", "").split(".");
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0").slice(0, 2));

  return negative ? -cents : cents;
}
