import { type Community, type CommunitySummary, communityIconSchema } from "@naji/schemas";

import { summarizeTrades } from "../../shared/money/trade-summary.js";
import type { CustomerTradeGroup } from "../../shared/prisma/trade-totals.js";

type CommunityRow = {
  id: string;
  name: string;
  icon: string;
  link: string | null;
  note: string | null;
  members: { customer: { id: string; name: string } }[];
};

export function toCommunity({ id, name, icon, link, note }: CommunityRow): Community {
  return { id, name, icon: communityIconSchema.parse(icon), link, note };
}

export function toCommunitySummary(row: CommunityRow, groups: CustomerTradeGroup[]): CommunitySummary {
  const members = row.members.map(({ customer }) => customer).sort((a, b) => a.name.localeCompare(b.name));
  const memberIds = new Set(members.map(({ id }) => id));

  return {
    ...toCommunity(row),
    members,
    ...summarizeTrades(groups.filter(({ customerId }) => customerId !== null && memberIds.has(customerId))),
  };
}
