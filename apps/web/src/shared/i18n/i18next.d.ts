import "i18next";

import type enAccount from "@/shared/i18n/resources/en-US/account.json";
import type enAuth from "@/shared/i18n/resources/en-US/auth.json";
import type enCatalog from "@/shared/i18n/resources/en-US/catalog.json";
import type enCommon from "@/shared/i18n/resources/en-US/common.json";
import type enCommunities from "@/shared/i18n/resources/en-US/communities.json";
import type enConnect from "@/shared/i18n/resources/en-US/connect.json";
import type enCustomers from "@/shared/i18n/resources/en-US/customers.json";
import type enErrors from "@/shared/i18n/resources/en-US/errors.json";
import type enFilters from "@/shared/i18n/resources/en-US/filters.json";
import type enInventory from "@/shared/i18n/resources/en-US/inventory.json";
import type enLanding from "@/shared/i18n/resources/en-US/landing.json";
import type enLayout from "@/shared/i18n/resources/en-US/layout.json";
import type enPerformance from "@/shared/i18n/resources/en-US/performance.json";
import type enTransactions from "@/shared/i18n/resources/en-US/transactions.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: {
      common: typeof enCommon;
      layout: typeof enLayout;
      landing: typeof enLanding;
      auth: typeof enAuth;
      account: typeof enAccount;
      connect: typeof enConnect;
      performance: typeof enPerformance;
      filters: typeof enFilters;
      inventory: typeof enInventory;
      transactions: typeof enTransactions;
      customers: typeof enCustomers;
      communities: typeof enCommunities;
      catalog: typeof enCatalog;
      errors: typeof enErrors;
    };
  }
}
