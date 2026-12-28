import { describe, expect, it } from "vitest";

import { importsOf, moduleNames } from "../../../../test/support/sources.js";

describe("deletion boundaries", () => {
  it.each(["catalog", "customers"])("%s never imports transactions", async (module) => {
    expect(await importsOf(module, ["transactions"])).toEqual([]);
  });

  it("is imported by no other module", async () => {
    const others = (await moduleNames()).filter((name) => name !== "deletion");
    const imports = await Promise.all(others.map((module) => importsOf(module, ["deletion"])));

    expect(imports.flat()).toEqual([]);
  });
});
