import { describe, expect, it } from "vitest";

import { router } from "@/app/router";

describe("router", () => {
  it("does not preload routes on link intent", () => {
    expect(router.options.defaultPreload).toBeFalsy();
  });

  it("restores scroll when returning through history", () => {
    expect(router.options.scrollRestoration).toBe(true);
  });
});
