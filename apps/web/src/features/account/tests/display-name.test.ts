import { describe, expect, it } from "vitest";

import { initialsFromName, splitDisplayName } from "../utils/display-name";

describe("splitDisplayName", () => {
  it("splits on the first space", () => {
    expect(splitDisplayName("Jonathan Viebrantz")).toEqual({ firstName: "Jonathan", lastName: "Viebrantz" });
  });

  it("keeps extra words in the last name", () => {
    expect(splitDisplayName("Mary Jane Smith")).toEqual({ firstName: "Mary", lastName: "Jane Smith" });
  });

  it("leaves last name empty when there is one word", () => {
    expect(splitDisplayName("player")).toEqual({ firstName: "player", lastName: "" });
  });
});

describe("initialsFromName", () => {
  it("uses the first letters of first and last name", () => {
    expect(initialsFromName("Jonathan Viebrantz")).toBe("JV");
  });

  it("uses one letter when there is no last name", () => {
    expect(initialsFromName("Ana")).toBe("A");
  });
});
