import { describe, expect, it } from "vitest";

import { requestHash } from "./request-hash.js";

describe("requestHash", () => {
  it("ignores key order, also in nested objects", () => {
    const left = { total: "100.00", newAsset: { name: "Sword", categoryId: "c" }, quantity: 1 };
    const right = { quantity: 1, newAsset: { categoryId: "c", name: "Sword" }, total: "100.00" };

    expect(requestHash(left)).toBe(requestHash(right));
  });

  it("changes when a value changes", () => {
    expect(requestHash({ total: "100.00" })).not.toBe(requestHash({ total: "100.01" }));
  });

  it("keeps array order significant and ignores undefined values", () => {
    expect(requestHash({ list: [1, 2] })).not.toBe(requestHash({ list: [2, 1] }));
    expect(requestHash({ a: 1, b: undefined })).toBe(requestHash({ a: 1 }));
  });
});
