import { formatDate, formatDateTime, formatShortPeriod, type Period } from "@/shared/format/date";
import { formatFileSize } from "@/shared/format/file-size";
import { formatHours } from "@/shared/format/hours";
import { formatAxisMoney, formatMoney, formatSigned, maskMoneyInput, parseMoneyInput } from "@/shared/format/money";
import { formatPercent, formatWholePercent } from "@/shared/format/percent";
import { formatPhone } from "@/shared/format/phone";
import { formatQuantity } from "@/shared/format/quantity";
import { useLocale } from "@/shared/i18n/store";

export function useFormat() {
  const locale = useLocale();

  return {
    locale,
    money: (value: string) => formatMoney(value, locale),
    signed: (value: string) => formatSigned(value, locale),
    axisMoney: (value: number) => formatAxisMoney(value, locale),
    percent: (value: string) => formatPercent(value, locale).text,
    wholePercent: (value: number) => formatWholePercent(value, locale),
    quantity: (value: number) => formatQuantity(value, locale),
    parseMoney: (text: string) => parseMoneyInput(text, locale),
    maskMoney: (text: string, source: "type" | "paste") => maskMoneyInput(text, source, locale),
    date: (value: string) => formatDate(value, locale),
    dateTime: (value: string) => formatDateTime(value, locale),
    shortPeriod: (period: Period, withYear: boolean) => formatShortPeriod(period, locale, withYear),
    hours: (minutes: number) => formatHours(minutes, locale),
    fileSize: (bytes: number) => formatFileSize(bytes, locale),
    phone: formatPhone,
  };
}
