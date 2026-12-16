import { beforeEach, describe, expect, it } from "vitest";

import { axisPercent, formatBucketLabel, formatTick, tooltipPercent } from "@/components/performance/chart-format";
import i18n from "@/shared/i18n/i18n";

describe("chart ticks", () => {
  beforeEach(() => {
    void i18n.changeLanguage("en-US");
  });

  it.each([
    ["pt-BR", "day", "09/12"],
    ["en-US", "day", "12/09"],
    ["pt-BR", "month", "12/26"],
    ["en-US", "month", "12/26"],
  ] as const)("%s %s tick", (locale, granularity, expected) => {
    const start = granularity === "month" ? "2026-12-01" : "2026-12-09";

    expect(formatTick(start, granularity, locale)).toBe(expected);
  });

  it.each([
    ["pt-BR", "09/12, 18:00", "09/12/2026 18:00"],
    ["en-US", "12/09, 6:00 PM", "12/09/2026 6:00 PM"],
  ] as const)("formats an hourly tick and tooltip in %s", (locale, tick, label) => {
    const start = "2026-12-09T18:00";

    expect(formatTick(start, "hour", locale)).toBe(tick);
    expect(formatBucketLabel(start, "hour", locale)).toBe(label);
  });

  it.each([
    ["pt-BR", "day", "09/12/2026"],
    ["en-US", "day", "12/09/2026"],
    ["pt-BR", "week", "Semana de 09/12/2026"],
    ["en-US", "week", "Week of 12/09/2026"],
  ] as const)("%s %s bucket", async (locale, granularity, expected) => {
    await i18n.changeLanguage(locale);

    expect(formatBucketLabel("2026-12-09", granularity, locale)).toBe(expected);
  });
});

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
