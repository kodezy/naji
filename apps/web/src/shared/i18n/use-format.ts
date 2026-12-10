import { useLocale } from "./store";
import { formatAxisMoney, formatMoney, formatSigned, maskMoneyInput, parseMoneyInput } from "@/shared/format/money";
import { formatQuantity } from "@/shared/format/quantity";

export function useFormat() {
  const locale = useLocale();

  return {
    locale,
    money: (value: string) => formatMoney(value, locale),
    signed: (value: string) => formatSigned(value, locale),
    axisMoney: (value: number) => formatAxisMoney(value, locale),
    quantity: (value: number) => formatQuantity(value, locale),
    parseMoney: (text: string) => parseMoneyInput(text, locale),
    maskMoney: (text: string, source: "type" | "paste") => maskMoneyInput(text, source, locale),
  };
}
