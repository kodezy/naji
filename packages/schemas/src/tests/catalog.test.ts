import { describe, expect, it } from "vitest";

import {
  createCategorySchema,
  createGameSchema,
  createServiceSchema,
  updateAssetSchema,
  updateCategorySchema,
  updateGameSchema,
  updateServiceSchema,
} from "../catalog.js";

describe("catalog schemas", () => {
  it("trims names and rejects empty ones", () => {
    expect(createGameSchema.parse({ name: "  RuneScape " })).toEqual({ name: "RuneScape" });
    expect(createGameSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createGameSchema.safeParse({ name: "RuneScape", currency: { name: "Zeny" } }).success).toBe(false);
  });

  it("rejects unknown keys on updates", () => {
    expect(updateAssetSchema.safeParse({ name: "Sword", gameId: "x" }).success).toBe(false);
    expect(updateGameSchema.safeParse({ name: "RuneScape", currencyAssetId: "x" }).success).toBe(false);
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

  it("trims a service name and requires its game and category", () => {
    expect(createServiceSchema.parse({ gameId: "g1", serviceCategoryId: "t1", name: " Night run " })).toEqual({
      gameId: "g1",
      serviceCategoryId: "t1",
      name: "Night run",
    });
    expect(createServiceSchema.safeParse({ gameId: "g1", name: "Night run" }).success).toBe(false);
    expect(createServiceSchema.safeParse({ serviceCategoryId: "t1", name: "Night run" }).success).toBe(false);
    expect(createServiceSchema.safeParse({ gameId: "g1", serviceCategoryId: "t1", name: "   " }).success).toBe(false);
  });

  it("accepts a rename or a category change on a service and nothing else", () => {
    expect(updateServiceSchema.parse({ serviceCategoryId: "t2" })).toEqual({ serviceCategoryId: "t2" });
    expect(updateServiceSchema.parse({ name: " Dawn run " })).toEqual({ name: "Dawn run" });
    expect(updateServiceSchema.safeParse({ gameId: "g2" }).success).toBe(false);
  });

  it.each([updateAssetSchema, updateServiceSchema])("rejects an update with no field", (schema) => {
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ name: undefined }).success).toBe(false);
  });
});
