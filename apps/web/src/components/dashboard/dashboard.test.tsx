import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TrendingUp } from "lucide-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StatCard } from "@/components/dashboard/stat-card";
import { SidebarProvider } from "@/components/ui/sidebar";
import { DashboardPage } from "@/pages/dashboard";
import { apiFetch } from "@/shared/api/client";
import { dashboardSearchSchema } from "@/shared/filters/search";

vi.mock("@/shared/api/client", () => ({ apiFetch: vi.fn() }));

const fetcher = vi.mocked(apiFetch);

const totals = { totalPurchases: "360.00", totalSales: "180.00", realizedProfit: "60.00", transactions: 3 };

const responses: Record<string, unknown> = {
  "/api/dashboard/summary": totals,
  "/api/dashboard/series": {
    granularity: "week",
    buckets: [
      { start: "2026-11-02", purchases: "360.00", sales: "0.00", profit: "0.00", cumulativeProfit: "0.00" },
      { start: "2026-11-09", purchases: "0.00", sales: "180.00", profit: "60.00", cumulativeProfit: "60.00" },
    ],
  },
  "/api/dashboard/top-customers": [{ customerId: "cu1", name: "Ana", value: "100.00", transactions: 2 }],
  "/api/dashboard/top-assets": [{ assetId: "x1", name: "Sword", category: "Item", value: "60.00" }],
  "/api/dashboard/inventory": [
    { assetId: "x1", name: "Sword", category: "Item", quantity: 2, cost: "240.00", averageCost: "120.00" },
  ],
};

function renderDashboard(url: string) {
  const root = createRootRoute();
  const dashboard = createRoute({
    getParentRoute: () => root,
    path: "/dashboard",
    validateSearch: dashboardSearchSchema,
    component: () => (
      <SidebarProvider>
        <DashboardPage />
      </SidebarProvider>
    ),
  });
  const transactions = createRoute({
    getParentRoute: () => root,
    path: "/transactions",
    validateSearch: dashboardSearchSchema,
    component: () => null,
  });
  const router = createRouter({
    routeTree: root.addChildren([dashboard, transactions]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
}

function callsTo(path: string): URLSearchParams[] {
  return fetcher.mock.calls
    .filter(([called]) => called.startsWith(`${path}?`))
    .map(([called]) => new URLSearchParams(called.split("?")[1]));
}

describe("DashboardPage", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path) => responses[path.split("?")[0] ?? ""] ?? []);
  });

  it("reads granularity from the URL and sends it to the API", async () => {
    renderDashboard("/dashboard?granularity=week&from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(callsTo("/api/dashboard/series")).toHaveLength(1));
    await waitFor(() => expect(callsTo("/api/dashboard/top-customers")).toHaveLength(1));
    await waitFor(() => expect(callsTo("/api/dashboard/top-assets")).toHaveLength(1));

    expect(Object.fromEntries(callsTo("/api/dashboard/series")[0] ?? [])).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      granularity: "week",
    });
    expect(callsTo("/api/dashboard/top-customers")[0]?.get("metric")).toBe("profit");
    expect(callsTo("/api/dashboard/top-assets")[0]?.get("metric")).toBe("profit");
  });

  it("defaults the period to this month and the metric to profit", async () => {
    renderDashboard("/dashboard");

    await waitFor(() => expect(callsTo("/api/dashboard/summary")).toHaveLength(1));

    const params = callsTo("/api/dashboard/summary")[0];

    expect(params?.get("from")).toMatch(/^\d{4}-\d{2}-01$/);
    expect(params?.get("to")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(callsTo("/api/dashboard/top-customers")[0]?.get("metric") ?? "profit").toBe("profit");
    expect(callsTo("/api/dashboard/top-assets")[0]?.get("metric") ?? "profit").toBe("profit");
  });

  it("updates the URL when the period changes", async () => {
    const router = renderDashboard("/dashboard?from=2026-11-01&to=2026-11-30");

    await userEvent.click(await screen.findByRole("button", { name: "Period" }));
    await userEvent.click(await screen.findByRole("button", { name: "Last 7 days" }));

    await waitFor(() => expect(router.state.location.search).toHaveProperty("from"));

    expect(router.state.location.search.to).toBeDefined();
    expect(router.state.location.search.from).not.toBe("2026-11-01");
  });

  it("updates the URL when granularity changes and refetches top customers when the metric changes", async () => {
    const router = renderDashboard("/dashboard?from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(callsTo("/api/dashboard/top-customers")).toHaveLength(1));

    await userEvent.click(await screen.findByRole("radio", { name: "Month" }));
    await waitFor(() => expect(router.state.location.search.granularity).toBe("month"));

    const customers = (await screen.findByText("Top customers")).closest("[data-slot=card]") as HTMLElement;
    const assets = (await screen.findByText("Top assets")).closest("[data-slot=card]") as HTMLElement;

    await userEvent.click(within(customers).getByRole("radio", { name: "Volume" }));

    await waitFor(() => expect(callsTo("/api/dashboard/top-customers").length).toBeGreaterThanOrEqual(2));
    expect(callsTo("/api/dashboard/top-customers").at(-1)?.get("metric")).toBe("volume");
    expect(callsTo("/api/dashboard/top-assets").at(-1)?.get("metric")).toBe("profit");
    expect(router.state.location.search).not.toHaveProperty("metric");

    await userEvent.click(within(assets).getByRole("radio", { name: "Volume" }));

    await waitFor(() => expect(callsTo("/api/dashboard/top-assets").length).toBeGreaterThanOrEqual(2));
    expect(callsTo("/api/dashboard/top-assets").at(-1)?.get("metric")).toBe("volume");
    expect(router.state.location.search).not.toHaveProperty("metric");
  });

  it("requests the inventory without a period", async () => {
    renderDashboard("/dashboard?from=2026-11-01&to=2026-11-30&gameId=g1");

    await waitFor(() => expect(callsTo("/api/dashboard/inventory")).toHaveLength(1));

    const params = callsTo("/api/dashboard/inventory")[0];

    expect(params?.has("from")).toBe(false);
    expect(params?.has("to")).toBe(false);
    expect(params?.get("gameId")).toBe("g1");
  });

  it("links a top customer to the transactions with the period and filters", async () => {
    renderDashboard("/dashboard?from=2026-11-01&to=2026-11-30&gameId=g1");

    const link = await screen.findByRole("link", { name: /Ana/ });
    const href = new URL(link.getAttribute("href") ?? "", "http://x");

    expect(href.pathname).toBe("/transactions");
    expect(Object.fromEntries(href.searchParams)).toEqual({
      customerId: "cu1",
      gameId: "g1",
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("shows the four indicators", async () => {
    renderDashboard("/dashboard?from=2026-11-01&to=2026-11-30");

    const card = async (label: string) =>
      (await screen.findByText(label, { selector: "p" })).closest("[data-slot=card]") as HTMLElement;
    const text = (element: HTMLElement) => element.textContent?.replaceAll("\u00a0", " ");

    await waitFor(async () => expect(text(await card("Purchases"))).toContain("R$ 360,00"));

    expect(text(await card("Sales"))).toContain("R$ 180,00");
    expect(text(await card("Profit"))).toContain("+R$ 60,00");
    expect(text(await card("Transactions"))).toContain("3");
    expect(await screen.findByText("Top assets")).toBeInTheDocument();
  });

  it("shows the empty state when the period has no transactions", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/dashboard/summary")
        ? { totalPurchases: "0.00", totalSales: "0.00", realizedProfit: "0.00", transactions: 0 }
        : (responses[path.split("?")[0] ?? ""] ?? []),
    );

    renderDashboard("/dashboard?from=2026-11-01&to=2026-11-30");

    expect((await screen.findAllByText("No activity in this period")).length).toBeGreaterThan(0);
  });
});

describe("StatCard", () => {
  it("shows a loading state without a value", () => {
    const { container } = render(<StatCard label="Profit" icon={TrendingUp} value={null} />);

    expect(container.querySelectorAll("[data-slot=skeleton]")).toHaveLength(1);
  });
});
