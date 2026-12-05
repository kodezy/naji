import type { Tone } from "@/shared/format/money";

const PERCENT = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const MINUS = "−";

export function formatDelta(current: string, previous: string): { text: string; tone: Tone } {
  const before = Number(previous);

  if (before === 0) {
    return { text: "—", tone: "neutral" };
  }

  const change = ((Number(current) - before) / Math.abs(before)) * 100;
  const text = PERCENT.format(Math.abs(change));

  if (text === PERCENT.format(0)) {
    return { text: `${text}%`, tone: "neutral" };
  }

  return change > 0 ? { text: `+${text}%`, tone: "profit" } : { text: `${MINUS}${text}%`, tone: "loss" };
}
