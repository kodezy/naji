import { z } from "zod";

import {
  amountSchema,
  isoDateSchema,
  isoDateTimeSchema,
  isPeriodOrdered,
  nameSchema,
  periodOrderIssue,
  searchSchema,
  uniqueIdsSchema,
} from "./common.js";

export const COMMUNITY_NETWORKS = ["WHATSAPP", "DISCORD", "TELEGRAM", "WEBSITE", "OTHER"] as const;

export const COMMUNITY_ICON_KEYS = [
  "whatsapp",
  "discord",
  "telegram",
  "message-circle",
  "messages-square",
  "headset",
  "send",
  "globe",
  "users-round",
  "hash",
  "at-sign",
  "megaphone",
  "handshake",
  "store",
  "shopping-bag",
  "gamepad-2",
  "castle",
  "crown",
  "shield",
  "swords",
  "gem",
  "coins",
  "link",
] as const;

export const communityNetworkSchema = z.enum(COMMUNITY_NETWORKS);
export const communityIconSchema = z.enum(COMMUNITY_ICON_KEYS);

export type CommunityNetwork = z.infer<typeof communityNetworkSchema>;
export type CommunityIcon = z.infer<typeof communityIconSchema>;

export const COMMUNITY_NETWORK_ICONS: Record<CommunityNetwork, CommunityIcon> = {
  WHATSAPP: "whatsapp",
  DISCORD: "discord",
  TELEGRAM: "telegram",
  WEBSITE: "globe",
  OTHER: "users-round",
};

export const LINK_MAX_LENGTH = 2048;
export const NOTE_MAX_LENGTH = 500;

export const linkSchema = z
  .string()
  .trim()
  .max(LINK_MAX_LENGTH)
  .refine(isWebAddress, "Enter a link that starts with http:// or https://");

const noteSchema = z.string().trim().max(NOTE_MAX_LENGTH);

export const createCommunitySchema = z.strictObject({
  name: nameSchema,
  network: communityNetworkSchema,
  icon: communityIconSchema.optional(),
  link: linkSchema.optional(),
  note: noteSchema.optional(),
  customerIds: uniqueIdsSchema.optional(),
});

export const updateCommunitySchema = z
  .strictObject({
    name: nameSchema.optional(),
    network: communityNetworkSchema.optional(),
    icon: communityIconSchema.optional(),
    link: linkSchema.nullable().optional(),
    note: noteSchema.nullable().optional(),
    customerIds: uniqueIdsSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), { message: "Send at least one field" });

export const communitiesQuerySchema = z
  .object({
    q: searchSchema,
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .refine(isPeriodOrdered, periodOrderIssue);

export const communitySchema = z.object({
  id: z.string(),
  name: z.string(),
  network: communityNetworkSchema,
  icon: communityIconSchema,
  link: z.string().nullable(),
  note: z.string().nullable(),
});

export const communitySummarySchema = communitySchema.extend({
  members: z.array(z.object({ id: z.string(), name: z.string() })),
  totalBought: amountSchema,
  totalSold: amountSchema,
  transactions: z.number().int(),
  realizedProfit: amountSchema,
  lastTransactionOn: isoDateTimeSchema.nullable(),
});

export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type UpdateCommunityInput = z.infer<typeof updateCommunitySchema>;
export type CommunitiesQuery = z.infer<typeof communitiesQuerySchema>;
export type Community = z.infer<typeof communitySchema>;
export type CommunitySummary = z.infer<typeof communitySummarySchema>;

function isWebAddress(value: string): boolean {
  if (!URL.canParse(value)) {
    return false;
  }

  const { protocol } = new URL(value);

  return protocol === "http:" || protocol === "https:";
}
