import { describe, expect, it } from "vitest";

import { filtersSchema, MAX_FILTER_IDS } from "../common.js";
import {
  communitiesQuerySchema,
  createCommunitySchema,
  LINK_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  updateCommunitySchema,
} from "../communities.js";
import { createCustomerSchema, newCustomerSchema, updateCustomerSchema } from "../customers.js";
import { inventoryQuerySchema } from "../inventory.js";

describe("community schemas", () => {
  it("trims the name, the link, and the note", () => {
    expect(
      createCommunitySchema.parse({
        name: " Guild ",
        link: " https://discord.gg/a ",
        note: " hi ",
      }),
    ).toEqual({ name: "Guild", icon: "users-round", link: "https://discord.gg/a", note: "hi" });
  });

  it("accepts only http and https links", () => {
    const parse = (link: string) => createCommunitySchema.safeParse({ name: "G", link }).success;

    expect(parse("http://site.com")).toBe(true);
    expect(parse("https://site.com/path?x=1")).toBe(true);
    expect(parse("javascript:alert(1)")).toBe(false);
    expect(parse("mailto:a@b.com")).toBe(false);
    expect(parse("data:text/html,x")).toBe(false);
    expect(parse("discord.gg/abc")).toBe(false);
    expect(parse("")).toBe(false);
  });

  it("limits the name, the link, and the note", () => {
    const base = { name: "G" };

    expect(createCommunitySchema.safeParse({ ...base, name: "a".repeat(101) }).success).toBe(false);
    expect(
      createCommunitySchema.safeParse({ ...base, link: `https://a.com/${"a".repeat(LINK_MAX_LENGTH)}` }).success,
    ).toBe(false);
    expect(createCommunitySchema.safeParse({ ...base, note: "a".repeat(NOTE_MAX_LENGTH + 1) }).success).toBe(false);
    expect(createCommunitySchema.safeParse({ ...base, note: "a".repeat(NOTE_MAX_LENGTH) }).success).toBe(true);
  });

  it("accepts a brand icon and rejects an unknown icon", () => {
    expect(createCommunitySchema.parse({ name: "G", icon: "discord" })).toEqual({ name: "G", icon: "discord" });
    expect(createCommunitySchema.safeParse({ name: "G", icon: "rocket" }).success).toBe(false);
  });

  it("requires a field on update and allows clearing the link and the note", () => {
    expect(updateCommunitySchema.safeParse({}).success).toBe(false);
    expect(updateCommunitySchema.parse({ link: null, note: null })).toEqual({ link: null, note: null });
    expect(updateCommunitySchema.safeParse({ id: "x", name: "G" }).success).toBe(false);
  });

  it("orders the period of the list query", () => {
    expect(communitiesQuerySchema.safeParse({ from: "2026-11-10", to: "2026-11-01" }).success).toBe(false);
    expect(communitiesQuerySchema.safeParse({ q: "gui", from: "2026-11-01", to: "2026-11-10" }).success).toBe(true);
  });
});

describe("community links on customers and filters", () => {
  it("accepts unique community ids on a customer", () => {
    expect(createCustomerSchema.parse({ name: "Ana", communityIds: ["a", "b"] })).toEqual({
      name: "Ana",
      communityIds: ["a", "b"],
    });
    expect(updateCustomerSchema.parse({ communityIds: [] })).toEqual({ communityIds: [] });
    expect(createCustomerSchema.safeParse({ name: "Ana", communityIds: ["a", "a"] }).success).toBe(false);
  });

  it("does not hold memberships to the filter limit", () => {
    const ids = Array.from({ length: MAX_FILTER_IDS + 1 }, (_, index) => `id-${index}`);

    expect(createCommunitySchema.parse({ name: "Guild", customerIds: ids }).customerIds).toEqual(ids);
    expect(updateCommunitySchema.parse({ customerIds: ids }).customerIds).toEqual(ids);
    expect(createCustomerSchema.parse({ name: "Ana", communityIds: ids }).communityIds).toEqual(ids);
    expect(updateCustomerSchema.parse({ communityIds: ids }).communityIds).toEqual(ids);
  });

  it("keeps the inline customer of a transaction without communities", () => {
    expect(newCustomerSchema.safeParse({ name: "Ana", communityIds: ["a"] }).success).toBe(false);
    expect(newCustomerSchema.parse({ name: "Ana" })).toEqual({ name: "Ana" });
  });

  it("parses communityId as a list of ids and leaves Inventory without it", () => {
    expect(filtersSchema.parse({ communityId: "a, b" }).communityId).toEqual(["a", "b"]);
    expect("communityId" in inventoryQuerySchema.shape).toBe(false);
  });
});
