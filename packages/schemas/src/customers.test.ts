import { describe, expect, it } from "vitest";

import { createCustomerSchema, updateCustomerSchema } from "./customers.js";

describe("customer schemas", () => {
  it("trims the name and keeps the phone optional", () => {
    expect(createCustomerSchema.parse({ name: " Ana " })).toEqual({ name: "Ana" });
  });

  it("rejects a name over 100 characters and a phone over 30", () => {
    expect(createCustomerSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ name: "Ana", phone: "1".repeat(31) }).success).toBe(false);
  });

  it("allows clearing the phone on update", () => {
    expect(updateCustomerSchema.parse({ phone: null })).toEqual({ phone: null });
  });

  it("rejects unknown keys on update", () => {
    expect(updateCustomerSchema.safeParse({ id: "x" }).success).toBe(false);
  });
});
