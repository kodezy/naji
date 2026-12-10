import { describe, expect, it } from "vitest";

import { axisPercent, tooltipPercent } from "./chart-format";

describe("percent chart format", () => {
  it("formats axis and tooltip percents, including absence", () => {
    expect(axisPercent(33.33, "pt-BR")).toBe("33,33%");
    expect(tooltipPercent(-10, "pt-BR")).toBe("−10,00%");
    expect(tooltipPercent(null, "pt-BR")).toBe("—");
    expect(tooltipPercent(Number.NaN, "pt-BR")).toBe("—");
    expect(axisPercent(33.33, "en-US")).toBe("33.33%");
    expect(tooltipPercent(-10, "en-US")).toBe("−10.00%");
  });
});
