import { describe, expect, it } from "vitest";

import { axisPercent, tooltipPercent } from "./chart-format";

describe("percent chart format", () => {
  it("formats axis and tooltip percents, including absence", () => {
    expect(axisPercent(33.33)).toBe("33,33%");
    expect(tooltipPercent(-10)).toBe("−10,00%");
    expect(tooltipPercent(null)).toBe("—");
    expect(tooltipPercent(Number.NaN)).toBe("—");
  });
});
