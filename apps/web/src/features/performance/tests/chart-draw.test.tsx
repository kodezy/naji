import type { Series } from "@naji/schemas";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProfitChart } from "@/features/performance/components/profit-chart";
import { PurchasesSalesChart } from "@/features/performance/components/purchases-sales-chart";
import { TrendChart } from "@/features/performance/components/trend-chart";

const series: Series = {
  granularity: "day",
  buckets: [
    {
      start: "2026-11-02",
      purchases: "100.00",
      sales: "0.00",
      serviceSales: "0.00",
      profit: "-10.00",
      cumulativeProfit: "-10.00",
      margin: null,
      roi: null,
    },
    {
      start: "2026-11-03",
      purchases: "0.00",
      sales: "80.00",
      serviceSales: "0.00",
      profit: "40.00",
      cumulativeProfit: "30.00",
      margin: "50.00",
      roi: "100.00",
    },
  ],
};

function mockMotion(reduced: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: reduced && query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

function mockChartSize() {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(640);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(256);
  Object.defineProperty(SVGElement.prototype, "getTotalLength", {
    configurable: true,
    value: () => 200,
  });
}

function curves(container: HTMLElement) {
  return [...container.querySelectorAll(".recharts-line-curve")];
}

describe("chart draw", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(SVGElement.prototype, "getTotalLength");
  });

  it.each([
    ["Margin", "50.00%"],
    ["ROI", "100.00%"],
  ] as const)("shows the hourly %s tooltip even before the first asset sale", async (name, percent) => {
    mockMotion(true);
    mockChartSize();
    const user = userEvent.setup();
    const hourlySeries: Series = {
      granularity: "hour",
      buckets: series.buckets.map((bucket, index) => ({ ...bucket, start: `2026-11-02T0${index}:00` })),
    };

    render(<TrendChart series={hourlySeries} empty={false} />);
    await user.click(screen.getByRole("radio", { name }));
    await user.tab();

    expect(await screen.findByText("11/02/2026 12:00 AM")).toBeVisible();
    expect(screen.getByText("No asset sales yet")).toBeVisible();

    await user.keyboard("{ArrowRight}");

    expect(await screen.findByText("11/02/2026 1:00 AM")).toBeVisible();
    expect(screen.getByText(percent, { selector: "span" })).toBeVisible();
  });

  it("says the sales had no cost when only ROI has no value", async () => {
    mockMotion(true);
    mockChartSize();
    const user = userEvent.setup();
    const costless: Series = {
      ...series,
      buckets: series.buckets.map((bucket) => ({ ...bucket, margin: "100.00", roi: null })),
    };

    render(<TrendChart series={costless} empty={false} />);
    await user.click(screen.getByRole("radio", { name: "ROI" }));
    await user.tab();

    expect(await screen.findByText("Sales without cost")).toBeVisible();
    expect(screen.queryByText("No asset sales yet")).not.toBeInTheDocument();
  });

  it("reveals lines along the stroke", () => {
    mockMotion(false);
    mockChartSize();

    const cumulative = render(<TrendChart series={series} empty={false} />);
    const purchases = render(<PurchasesSalesChart series={series} empty={false} />);

    expect(curves(cumulative.container)).toHaveLength(1);
    expect(curves(cumulative.container)[0]).toHaveAttribute("stroke-dasharray", expect.stringMatching(/px/));
    expect(curves(purchases.container)).toHaveLength(2);
    expect(curves(purchases.container).every((curve) => curve.getAttribute("stroke-dasharray")?.includes("px"))).toBe(
      true,
    );

    const before = curves(purchases.container).map((curve) => curve.getAttribute("stroke-dasharray"));

    purchases.rerender(<PurchasesSalesChart series={series} empty={false} />);

    expect(curves(purchases.container).map((curve) => curve.getAttribute("stroke-dasharray"))).toEqual(before);
  });

  it("redraws the line for the selected indicator and names the card after it", async () => {
    mockMotion(true);
    mockChartSize();
    const user = userEvent.setup();

    render(<TrendChart series={series} empty={false} />);

    expect(screen.getByText("Cumulative profit")).toBeVisible();
    expect(screen.getByRole("radio", { name: "Cumulative" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "ROI" }));

    expect(screen.getByText("ROI", { selector: "[data-slot=card-title]" })).toBeVisible();
    expect(screen.queryByText("Cumulative profit")).toBeNull();
  });

  it.each(["Margin", "ROI"])("draws %s from zero until the first asset sale", async (name) => {
    mockMotion(true);
    mockChartSize();
    const user = userEvent.setup();

    const { container } = render(<TrendChart series={series} empty={false} />);

    await user.click(screen.getByRole("radio", { name }));

    const [start, sale] = [...(curves(container)[0]?.getAttribute("d") ?? "").matchAll(/[ML][^,]+,([\d.]+)/g)];
    const zero = Number(container.querySelector(".recharts-reference-line-line")?.getAttribute("y1"));

    expect(Number(start?.[1])).toBeCloseTo(zero);
    expect(Number(sale?.[1])).toBeLessThan(zero);
  });

  it("starts profit bars with no height", () => {
    mockMotion(false);
    mockChartSize();

    const { container } = render(<ProfitChart series={series} empty={false} />);
    const bars = [...container.querySelectorAll(".recharts-bar-rectangle")];

    expect(bars.length).toBe(series.buckets.length);
    expect(bars.every((bar) => bar.querySelector("path") == null)).toBe(true);
  });

  it("shows profit bars in place when reduced motion is requested", () => {
    mockMotion(true);
    mockChartSize();

    const { container } = render(<ProfitChart series={series} empty={false} />);
    const bars = [...container.querySelectorAll(".recharts-bar-rectangle path")];

    expect(bars).toHaveLength(series.buckets.length);
  });

  it("shows lines in place when reduced motion is requested", () => {
    mockMotion(true);
    mockChartSize();

    const { container } = render(<TrendChart series={series} empty={false} />);
    const [curve] = curves(container);

    expect(curve).toBeTruthy();
    expect(curve).not.toHaveAttribute("stroke-dasharray");
  });
});
