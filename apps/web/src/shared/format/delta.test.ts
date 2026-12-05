import { describe, expect, it } from "vitest";

import { formatDelta } from "./delta";

describe("formatDelta", () => {
  it("shows a signed percentage with a comma", () => {
    expect(formatDelta("150.00", "100.00")).toEqual({ text: "+50,0%", tone: "profit" });
    expect(formatDelta("75.00", "100.00")).toEqual({ text: "−25,0%", tone: "loss" });
  });

  it("is neutral when the previous value is zero", () => {
    expect(formatDelta("50.00", "0.00")).toEqual({ text: "—", tone: "neutral" });
    expect(formatDelta("0.00", "0.00")).toEqual({ text: "—", tone: "neutral" });
  });

  it("is neutral when nothing changed", () => {
    expect(formatDelta("100.00", "100.00")).toEqual({ text: "0,0%", tone: "neutral" });
  });

  it("measures against the magnitude of a negative previous value", () => {
    expect(formatDelta("-50.00", "-100.00")).toEqual({ text: "+50,0%", tone: "profit" });
    expect(formatDelta("100.00", "-100.00")).toEqual({ text: "+200,0%", tone: "profit" });
  });
});
