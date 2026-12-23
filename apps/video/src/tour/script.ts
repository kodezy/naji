import type { ComponentType } from "react";

import type { Copy } from "../locale/locale";
import { Communities } from "../platform/pages/communities";
import { Inventory } from "../platform/pages/inventory";
import { Results } from "../platform/pages/results";
import { Transactions } from "../platform/pages/transactions";
import type { PageName } from "../platform/platform-window";
import { TRANSACTIONS_AT } from "./assistant-beats";

export type PageCue = {
  start: number;
  page: PageName;
  action: keyof Copy["actions"];
  content: ComponentType<{ split: number }>;
};

const PREVIOUS_LOOP = -300;

export const SPLIT_AT = 320;
export const RESULTS_AT = 730;

export const PAGES: PageCue[] = [
  { start: PREVIOUS_LOOP, page: "results", action: "transaction", content: Results },
  { start: 30, page: "inventory", action: "transaction", content: Inventory },
  { start: 180, page: "communities", action: "community", content: Communities },
  { start: SPLIT_AT + TRANSACTIONS_AT, page: "transactions", action: "transaction", content: Transactions },
  { start: RESULTS_AT, page: "results", action: "transaction", content: Results },
];
