import { type Customer, type CustomerSummary, communityIconSchema } from "@naji/schemas";

import { summarizeTrades, type TradeGroup } from "../../shared/money/trade-summary.js";

export type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  communities: { community: { id: string; name: string; icon: string } }[];
};

export function toCustomer({ id, name, phone, communities }: CustomerRow): Customer {
  return {
    id,
    name,
    phone,
    communities: communities
      .map(({ community }) => community)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ id, name, icon }) => ({ id, name, icon: communityIconSchema.parse(icon) })),
  };
}

export function toCustomerSummary(row: CustomerRow, groups: TradeGroup[]): CustomerSummary {
  return { ...toCustomer(row), ...summarizeTrades(groups) };
}
