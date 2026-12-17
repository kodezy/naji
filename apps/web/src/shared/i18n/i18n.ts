import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { isLocale, LOCALES, readSavedLocale, resolveLocale } from "./locale";
import enAccount from "./resources/en-US/account.json";
import enAuth from "./resources/en-US/auth.json";
import enCatalog from "./resources/en-US/catalog.json";
import enCommon from "./resources/en-US/common.json";
import enCommunities from "./resources/en-US/communities.json";
import enCustomers from "./resources/en-US/customers.json";
import enErrors from "./resources/en-US/errors.json";
import enFilters from "./resources/en-US/filters.json";
import enInventory from "./resources/en-US/inventory.json";
import enLayout from "./resources/en-US/layout.json";
import enPerformance from "./resources/en-US/performance.json";
import enTransactions from "./resources/en-US/transactions.json";
import ptAccount from "./resources/pt-BR/account.json";
import ptAuth from "./resources/pt-BR/auth.json";
import ptCatalog from "./resources/pt-BR/catalog.json";
import ptCommon from "./resources/pt-BR/common.json";
import ptCommunities from "./resources/pt-BR/communities.json";
import ptCustomers from "./resources/pt-BR/customers.json";
import ptErrors from "./resources/pt-BR/errors.json";
import ptFilters from "./resources/pt-BR/filters.json";
import ptInventory from "./resources/pt-BR/inventory.json";
import ptLayout from "./resources/pt-BR/layout.json";
import ptPerformance from "./resources/pt-BR/performance.json";
import ptTransactions from "./resources/pt-BR/transactions.json";

export const NAMESPACES = [
  "common",
  "layout",
  "auth",
  "account",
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
    auth: enAuth,
    account: enAccount,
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
    auth: ptAuth,
    account: ptAccount,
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
