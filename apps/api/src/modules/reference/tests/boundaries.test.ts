import { describe, expect, it } from "vitest";

import { importsOf, moduleNames } from "../../../../test/support/sources.js";

describe("reference boundaries", () => {
  it.each(["performance", "inventory", "transactions"])("%s never imports it", async (module) => {
    expect(await importsOf(module, ["reference"])).toEqual([]);
  });

  it("imports no other domain module", async () => {
    const others = (await moduleNames()).filter((name) => name !== "reference");

    expect(await importsOf("reference", others)).toEqual([]);
  });
});
