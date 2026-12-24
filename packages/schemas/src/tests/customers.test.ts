import { describe, expect, it } from "vitest";

import { createCustomerSchema, updateCustomerSchema } from "../customers.js";

describe("customer schemas", () => {
  it("trims the name and keeps the phone optional", () => {
    expect(createCustomerSchema.parse({ name: " Ana " })).toEqual({ name: "Ana" });
  });

  it("rejects a name over 100 characters and a phone that is not E.164", () => {
    expect(createCustomerSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ name: "Ana", phone: "11988880001" }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ name: "Ana", phone: "+55 11 99999-0000" }).success).toBe(false);
    expect(createCustomerSchema.parse({ name: "Ana", phone: "+5511999990000" })).toEqual({
      name: "Ana",
      phone: "+5511999990000",
    });
  });

  it("allows clearing the phone on update", () => {
    expect(updateCustomerSchema.parse({ phone: null })).toEqual({ phone: null });
  });

  it("rejects unknown keys on update", () => {
    expect(updateCustomerSchema.safeParse({ id: "x" }).success).toBe(false);
  });

  it("rejects an update with no field", () => {
    expect(updateCustomerSchema.safeParse({}).success).toBe(false);
  });
});
