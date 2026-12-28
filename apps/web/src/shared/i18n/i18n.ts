import { LOCALES } from "@naji/schemas";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { isLocale, readSavedLocale, resolveLocale } from "@/shared/i18n/locale";
import enAccount from "@/shared/i18n/resources/en-US/account.json";
import enAuth from "@/shared/i18n/resources/en-US/auth.json";
import enCatalog from "@/shared/i18n/resources/en-US/catalog.json";
import enCommon from "@/shared/i18n/resources/en-US/common.json";
import enCommunities from "@/shared/i18n/resources/en-US/communities.json";
import enConnect from "@/shared/i18n/resources/en-US/connect.json";
import enCustomers from "@/shared/i18n/resources/en-US/customers.json";
import enErrors from "@/shared/i18n/resources/en-US/errors.json";
import enFilters from "@/shared/i18n/resources/en-US/filters.json";
import enInventory from "@/shared/i18n/resources/en-US/inventory.json";
import enLanding from "@/shared/i18n/resources/en-US/landing.json";
import enLayout from "@/shared/i18n/resources/en-US/layout.json";
import enPerformance from "@/shared/i18n/resources/en-US/performance.json";
import enTransactions from "@/shared/i18n/resources/en-US/transactions.json";
import ptAccount from "@/shared/i18n/resources/pt-BR/account.json";
import ptAuth from "@/shared/i18n/resources/pt-BR/auth.json";
import ptCatalog from "@/shared/i18n/resources/pt-BR/catalog.json";
import ptCommon from "@/shared/i18n/resources/pt-BR/common.json";
import ptCommunities from "@/shared/i18n/resources/pt-BR/communities.json";
import ptConnect from "@/shared/i18n/resources/pt-BR/connect.json";
import ptCustomers from "@/shared/i18n/resources/pt-BR/customers.json";
import ptErrors from "@/shared/i18n/resources/pt-BR/errors.json";
import ptFilters from "@/shared/i18n/resources/pt-BR/filters.json";
import ptInventory from "@/shared/i18n/resources/pt-BR/inventory.json";
import ptLanding from "@/shared/i18n/resources/pt-BR/landing.json";
import ptLayout from "@/shared/i18n/resources/pt-BR/layout.json";
import ptPerformance from "@/shared/i18n/resources/pt-BR/performance.json";
import ptTransactions from "@/shared/i18n/resources/pt-BR/transactions.json";

export const NAMESPACES = [
  "common",
  "layout",
  "landing",
  "auth",
  "account",
  "connect",
  "performance",
  "filters",
  "inventory",
  "transactions",
  "customers",
  "communities",
  "catalog",
  "errors",
] as const;

const resources = {
  "en-US": {
    common: enCommon,
    layout: enLayout,
    landing: enLanding,
    auth: enAuth,
    account: enAccount,
    connect: enConnect,
    performance: enPerformance,
    filters: enFilters,
    inventory: enInventory,
    transactions: enTransactions,
    customers: enCustomers,
    communities: enCommunities,
    catalog: enCatalog,
    errors: enErrors,
  },
  "pt-BR": {
    common: ptCommon,
    layout: ptLayout,
    landing: ptLanding,
    auth: ptAuth,
    account: ptAccount,
    connect: ptConnect,
    performance: ptPerformance,
    filters: ptFilters,
    inventory: ptInventory,
    transactions: ptTransactions,
    customers: ptCustomers,
    communities: ptCommunities,
    catalog: ptCatalog,
    errors: ptErrors,
  },
};

const initialLocale = resolveLocale(
  typeof navigator === "undefined" ? [] : [navigator.language],
  typeof localStorage === "undefined" ? null : readSavedLocale(),
);

void i18n.use(initReactI18next).init({
  lng: initialLocale,
  fallbackLng: "en-US",
  supportedLngs: [...LOCALES],
  ns: [...NAMESPACES],
  defaultNS: "common",
  resources,
  interpolation: { escapeValue: false },
  initAsync: false,
  load: "currentOnly",
  react: { useSuspense: false },
});

if (typeof document !== "undefined" && isLocale(i18n.language)) {
  document.documentElement.lang = i18n.language;
}

export default i18n;
export { resources };
