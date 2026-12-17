import "i18next";

import type enAccount from "./resources/en-US/account.json";
import type enAuth from "./resources/en-US/auth.json";
import type enCatalog from "./resources/en-US/catalog.json";
import type enCommon from "./resources/en-US/common.json";
import type enCommunities from "./resources/en-US/communities.json";
import type enCustomers from "./resources/en-US/customers.json";
import type enErrors from "./resources/en-US/errors.json";
import type enFilters from "./resources/en-US/filters.json";
import type enInventory from "./resources/en-US/inventory.json";
import type enLayout from "./resources/en-US/layout.json";
import type enPerformance from "./resources/en-US/performance.json";
import type enTransactions from "./resources/en-US/transactions.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: {
      common: typeof enCommon;
      layout: typeof enLayout;
      auth: typeof enAuth;
      account: typeof enAccount;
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
