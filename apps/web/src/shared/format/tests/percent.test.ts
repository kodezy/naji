import { describe, expect, it } from "vitest";

import { formatPercent } from "../percent";

describe("formatPercent", () => {
  it.each([
    ["33.33", { text: "33,33%", tone: "profit" }],
    ["-10.00", { text: "−10,00%", tone: "loss" }],
    ["0", { text: "0,00%", tone: "neutral" }],
    ["0.00", { text: "0,00%", tone: "neutral" }],
    ["-0.00", { text: "0,00%", tone: "neutral" }],
  ])("formats %s", (value, expected) => {
    expect(formatPercent(value, "pt-BR")).toEqual(expected);
  });

  it("uses the selected locale separators", () => {
    expect(formatPercent("33.33", "en-US")).toEqual({ text: "33.33%", tone: "profit" });
    expect(formatPercent("-1234.5", "en-US")).toEqual({ text: "−1,234.50%", tone: "loss" });
  });
});
