import { describe, expect, it } from "vitest";

import { createGameSchema, updateAssetSchema, updateGameSchema } from "./catalog.js";

describe("catalog schemas", () => {
  it("trims names and rejects empty ones", () => {
    expect(createGameSchema.parse({ name: "  Tibia " })).toEqual({ name: "Tibia" });
    expect(createGameSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("rejects unknown keys on updates", () => {
    expect(updateAssetSchema.safeParse({ name: "Sword", gameId: "x" }).success).toBe(false);
    expect(updateGameSchema.safeParse({ name: "Tibia", currencyAssetId: "x" }).success).toBe(false);
  });
});
