import { describe, expect, it } from "vitest";

import { formatPercent } from "./percent";

describe("formatPercent", () => {
  it.each([
    ["33.33", { text: "33,33%", tone: "profit" }],
    ["-10.00", { text: "−10,00%", tone: "loss" }],
    ["0", { text: "0,00%", tone: "neutral" }],
    ["0.00", { text: "0,00%", tone: "neutral" }],
    ["-0.00", { text: "0,00%", tone: "neutral" }],
  ])("formats %s", (value, expected) => {
    expect(formatPercent(value)).toEqual(expected);
  });
});
