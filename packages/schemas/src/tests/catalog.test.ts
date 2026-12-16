import { describe, expect, it } from "vitest";

import {
  createCategorySchema,
  createGameSchema,
  updateAssetSchema,
  updateCategorySchema,
  updateGameSchema,
} from "../catalog.js";

describe("catalog schemas", () => {
  it("trims names and rejects empty ones", () => {
    expect(createGameSchema.parse({ name: "  Tibia " })).toEqual({ name: "Tibia" });
    expect(createGameSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createGameSchema.safeParse({ name: "Tibia", currency: { name: "Zeny" } }).success).toBe(false);
  });

  it("rejects unknown keys on updates", () => {
    expect(updateAssetSchema.safeParse({ name: "Sword", gameId: "x" }).success).toBe(false);
    expect(updateGameSchema.safeParse({ name: "Tibia", currencyAssetId: "x" }).success).toBe(false);
  });

  it("accepts a category icon from the curated set only", () => {
    expect(createCategorySchema.parse({ gameId: "g1", name: "Potions" })).toEqual({ gameId: "g1", name: "Potions" });
    expect(createCategorySchema.parse({ gameId: "g1", name: "Potions", icon: "flask-conical" }).icon).toBe(
      "flask-conical",
    );
    expect(createCategorySchema.safeParse({ gameId: "g1", name: "Potions", icon: "rocket" }).success).toBe(false);
    expect(createCategorySchema.safeParse({ name: "Potions" }).success).toBe(false);
  });

  it("requires a name or an icon on category updates", () => {
    expect(updateCategorySchema.safeParse({}).success).toBe(false);
    expect(updateCategorySchema.parse({ icon: "coins" })).toEqual({ icon: "coins" });
    expect(updateCategorySchema.parse({ name: " Mounts " })).toEqual({ name: "Mounts" });
  });
});
