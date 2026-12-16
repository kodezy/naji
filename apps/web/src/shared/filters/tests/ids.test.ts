import { describe, expect, it } from "vitest";

import { joinIds, parseIds } from "../ids";

describe("filter ids", () => {
  it("reads the comma form and a single id", () => {
    expect(parseIds("a,b, c")).toEqual(["a", "b", "c"]);
    expect(parseIds("a")).toEqual(["a"]);
    expect(parseIds(undefined)).toEqual([]);
    expect(parseIds(",")).toEqual([]);
  });

  it("writes nothing for an empty selection", () => {
    expect(joinIds(["a", "b"])).toBe("a,b");
    expect(joinIds([])).toBeUndefined();
  });
});
