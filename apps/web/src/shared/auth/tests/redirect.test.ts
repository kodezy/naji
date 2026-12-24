import { describe, expect, it } from "vitest";

import { safeRedirect } from "../redirect";

describe("safeRedirect", () => {
  it("keeps a local path with its query", () => {
    expect(safeRedirect("/transactions?x=1")).toBe("/transactions?x=1");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    undefined,
    42,
  ])("falls back for %s", (target) => {
    expect(safeRedirect(target)).toBe("/");
  });
});
