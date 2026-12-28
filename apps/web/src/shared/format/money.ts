import type { Locale } from "@naji/schemas";

import { MINUS, type Tone } from "@/shared/format/signed";
import { LOCALE_CONFIG } from "@/shared/i18n/locale";

const GROUPED_BR = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/;
const PLAIN_BR = /^\d+(,\d{1,2})?$/;
const DOT_DECIMAL = /^\d+\.\d{1,2}$/;
const GROUPED_US = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/;
const PLAIN_US = /^\d+(\.\d{1,2})?$/;

const cache = new Map<string, Intl.NumberFormat>();

export function formatMoney(value: string, locale: Locale): string {
  return moneyFormatter(locale, false).format(value as `${number}`);
}

export function formatAxisMoney(value: number, locale: Locale): string {
  return moneyFormatter(locale, true).format(value);
}

export function formatSigned(value: string, locale: Locale): { text: string; tone: Tone } {
  const negative = value.startsWith("-");
  const text = formatMoney(negative ? value.slice(1) : value, locale);
  const zero = formatMoney("0", locale);

  if (text === zero) {
    return { text, tone: "neutral" };
  }

  return negative ? { text: `${MINUS}${text}`, tone: "loss" } : { text: `+${text}`, tone: "profit" };
}

export function parseMoneyInput(text: string, locale: Locale): string | null {
  const cleaned = text.replace(/R\$/g, "").replace(/\$/g, "").replace(/\s/g, "");

  if (locale === "pt-BR") {
    if (GROUPED_BR.test(cleaned)) {
      return cleaned.replaceAll(".", "").replace(",", ".");
    }

    if (DOT_DECIMAL.test(cleaned)) {
      return cleaned;
    }

    return PLAIN_BR.test(cleaned) ? cleaned.replace(",", ".") : null;
  }

  if (GROUPED_US.test(cleaned)) {
    return cleaned.replaceAll(",", "");
  }

  return PLAIN_US.test(cleaned) ? cleaned : null;
}

export function maskMoneyInput(text: string, source: "type" | "paste", locale: Locale): string {
  return source === "paste" ? maskMoneyPaste(text, locale) : maskMoneyTyping(text, locale);
}

function moneyFormatter(locale: Locale, axis: boolean): Intl.NumberFormat {
  const key = `${locale}:${axis ? "axis" : "money"}`;
  const cached = cache.get(key);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: LOCALE_CONFIG[locale].currencySymbolCode,
    ...(axis ? { maximumFractionDigits: 0 } : {}),
  });

  cache.set(key, formatter);

  return formatter;
}

function maskMoneyTyping(text: string, locale: Locale): string {
  const digits = text.replace(/\D/g, "");

  if (digits === "") {
    return "";
  }

  const cents = BigInt(digits);
  const whole = cents / 100n;
  const fraction = cents % 100n;

  return formatMoney(`${whole}.${fraction.toString().padStart(2, "0")}`, locale);
}

function maskMoneyPaste(text: string, locale: Locale): string {
  const parsed = parseMoneyInput(text, locale);

  if (parsed === null) {
    return "";
  }

  return formatMoney(Number(parsed).toFixed(2), locale);
}
