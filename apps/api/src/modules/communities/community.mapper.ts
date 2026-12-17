import { type Community, type CommunitySummary, communityIconSchema } from "@naji/schemas";

import { summarizeTrades, type TradeGroup } from "../../shared/money/trade-summary.js";

type CommunityRow = {
  id: string;
  name: string;
  network: Community["network"];
  icon: string;
  link: string | null;
  note: string | null;
  members: { customer: { id: string; name: string } }[];
};

export function toCommunity({ id, name, network, icon, link, note }: CommunityRow): Community {
  return { id, name, network, icon: communityIconSchema.parse(icon), link, note };
}

export function toCommunitySummary(
  row: CommunityRow,
  groups: (TradeGroup & { customerId: string | null })[],
): CommunitySummary {
  const members = row.members.map(({ customer }) => customer).sort((a, b) => a.name.localeCompare(b.name));
  const memberIds = new Set(members.map(({ id }) => id));

  return {
    ...toCommunity(row),
    members,
    ...summarizeTrades(groups.filter(({ customerId }) => customerId !== null && memberIds.has(customerId))),
  };
}
