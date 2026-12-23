import { createContext, type ReactNode, useContext } from "react";

import { enUS } from "./en-US";
import { ptBR } from "./pt-BR";

export type Copy = typeof enUS;

export type Locale = "en-US" | "pt-BR";

const COPIES: Record<Locale, Copy> = { "en-US": enUS, "pt-BR": ptBR };

const LocaleContext = createContext<Locale>("en-US");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useCopy(): Copy {
  return COPIES[useContext(LocaleContext)];
}

export function useMoneyFormat(options?: Intl.NumberFormatOptions): (value: number) => string {
  const locale = useContext(LocaleContext);
  const { format } = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: COPIES[locale].currency,
    ...options,
  });

  return format;
}
