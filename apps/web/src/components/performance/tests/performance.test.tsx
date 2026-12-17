import { MAX_FILTER_IDS, seriesSchema } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TrendingUp } from "lucide-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StatCard } from "@/components/performance/stat-card";
import { SidebarProvider } from "@/components/ui/sidebar";
import { PerformancePage } from "@/pages/performance";
import { apiFetch } from "@/shared/api/client";
import { performanceSearchSchema } from "@/shared/filters/search";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", () => ({ apiFetch: vi.fn() }));

const fetcher = vi.mocked(apiFetch);

const totals = {
  totalPurchases: "360.00",
  totalSales: "180.00",
  realizedProfit: "60.00",
  transactions: 3,
};

const responses: Record<string, unknown> = {
  "/api/performance/summary": totals,
  "/api/performance/series": {
    granularity: "week",
    buckets: [
      {
        start: "2026-11-02",
        purchases: "360.00",
        sales: "0.00",
        profit: "0.00",
        cumulativeProfit: "0.00",
        margin: null,
        roi: null,
      },
      {
        start: "2026-11-09",
        purchases: "0.00",
        sales: "180.00",
        profit: "60.00",
        cumulativeProfit: "60.00",
        margin: "33.33",
        roi: "50.00",
      },
    ],
  },
  "/api/performance/top-customers": [{ customerId: "cu1", name: "Ana", value: "100.00", transactions: 2 }],
  "/api/performance/top-communities": [{ communityId: "m1", name: "Guild", value: "70.00", transactions: 3 }],
  "/api/games": [
    { id: "g1", name: "Tibia", createdAt: "2026-11-01T00:00:00Z" },
    { id: "g2", name: "Albion", createdAt: "2026-11-01T00:00:00Z" },
  ],
  "/api/accounts": [
    { id: "a1", gameId: "g1", name: "Knight" },
    { id: "a2", gameId: "g2", name: "Crafter" },
  ],
  "/api/performance/top-assets": [
    { assetId: "x1", gameId: "g1", game: "Tibia", name: "Sword", category: "Item", value: "60.00" },
    { assetId: "x2", gameId: "g2", game: "Albion", name: "Sword", category: "Item", value: "30.00" },
  ],
  "/api/performance/top-games": [{ gameId: "g2", name: "Albion", value: "90.00" }],
  "/api/performance/top-categories": [{ name: "Item", value: "90.00", categoryIds: ["c1", "c2"] }],
};

async function chooseGranularity(name: string) {
  await userEvent.click(await screen.findByRole("combobox", { name: "Granularity" }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

function renderPerformance(url: string) {
  const root = createRootRoute();
  const performance = createRoute({
    getParentRoute: () => root,
    path: "/performance",
    validateSearch: performanceSearchSchema,
    component: () => (
      <SidebarProvider>
        <PerformancePage />
      </SidebarProvider>
    ),
  });
  const transactions = createRoute({
    getParentRoute: () => root,
    path: "/transactions",
    validateSearch: performanceSearchSchema,
    component: () => null,
  });
  const router = createRouter({
    routeTree: root.addChildren([performance, transactions]),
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

describe("PerformancePage", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path) => {
      const [base, query] = path.split("?");

      if (base === "/api/performance/series") {
        const granularity = new URLSearchParams(query).get("granularity");
        const series = seriesSchema.parse(responses[base]);
        const buckets =
          granularity === "hour"
            ? series.buckets.map((bucket) => ({ ...bucket, start: `${bucket.start}T00:00` }))
            : series.buckets;

        return { granularity, buckets };
      }

      return responses[base ?? ""] ?? [];
    });
  });

  it("reads granularity from the URL and sends it to the API", async () => {
    renderPerformance("/performance?granularity=week&from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(callsTo("/api/performance/series")).toHaveLength(1));
    await waitFor(() => expect(callsTo("/api/performance/top-customers")).toHaveLength(1));
    await waitFor(() => expect(callsTo("/api/performance/top-assets")).toHaveLength(1));
    await waitFor(() => expect(callsTo("/api/performance/top-games")).toHaveLength(1));
    await waitFor(() => expect(callsTo("/api/performance/top-categories")).toHaveLength(1));

    expect(Object.fromEntries(callsTo("/api/performance/series")[0] ?? [])).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      granularity: "week",
    });
    expect(callsTo("/api/performance/top-customers")[0]?.get("metric")).toBe("profit");
    expect(callsTo("/api/performance/top-assets")[0]?.get("metric")).toBe("profit");
    expect(Object.fromEntries(callsTo("/api/performance/top-games")[0] ?? [])).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      metric: "profit",
    });
    expect(Object.fromEntries(callsTo("/api/performance/top-categories")[0] ?? [])).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      metric: "profit",
    });
  });

  it("defaults to day for long periods and restores it on Back", async () => {
    const router = renderPerformance("/performance?from=2026-01-01&to=2026-11-30");

    const selector = await screen.findByRole("combobox", { name: "Granularity" });
    expect(selector).toHaveTextContent("Day");
    await waitFor(() => expect(callsTo("/api/performance/series")[0]?.get("granularity")).toBe("day"));

    await userEvent.click(selector);
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["Hour", "Day", "Week", "Month"]);
    await userEvent.click(screen.getByRole("option", { name: "Hour" }));

    await waitFor(() => expect(callsTo("/api/performance/series").at(-1)?.get("granularity")).toBe("hour"));
    expect(router.state.location.search.granularity).toBe("hour");
    expect(screen.getByRole("combobox", { name: "Granularity" })).toHaveTextContent("Hour");

    router.history.back();

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Granularity" })).toHaveTextContent("Day"));
    expect(router.state.location.search.granularity).toBeUndefined();
  });

  it("puts game before granularity and period", async () => {
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    const granularity = await screen.findByRole("combobox", { name: "Granularity" });
    const game = screen.getByRole("combobox", { name: "Game" });
    const period = screen.getByRole("button", { name: "Period" });

    expect(granularity).toHaveTextContent("Day");
    expect(game.compareDocumentPosition(granularity) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(granularity.compareDocumentPosition(period) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("defaults the period to this month and the metric to profit", async () => {
    renderPerformance("/performance");

    await waitFor(() => expect(callsTo("/api/performance/summary")).toHaveLength(1));

    const params = callsTo("/api/performance/summary")[0];

    expect(params?.get("from")).toMatch(/^\d{4}-\d{2}-01$/);
    expect(params?.get("to")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(callsTo("/api/performance/top-customers")[0]?.get("metric") ?? "profit").toBe("profit");
    expect(callsTo("/api/performance/top-assets")[0]?.get("metric") ?? "profit").toBe("profit");
  });

  it("updates the URL when the period changes", async () => {
    const router = renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    await userEvent.click(await screen.findByRole("button", { name: "Period" }));
    await userEvent.click(await screen.findByRole("button", { name: "Last 7 days" }));

    await waitFor(() => expect(router.state.location.search).toHaveProperty("from"));

    expect(router.state.location.search.to).toBeDefined();
    expect(router.state.location.search.from).not.toBe("2026-11-01");
  });

  it("keeps the granularity dropdown on the URL value while series refetch", async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });

    fetcher.mockImplementation(async (path) => {
      const [base, query] = path.split("?");

      if (base === "/api/performance/series") {
        const granularity = new URLSearchParams(query).get("granularity");

        if (granularity === "month") {
          await hold;
        }

        return { ...(responses[base] as object), granularity };
      }

      return responses[base ?? ""] ?? [];
    });

    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(callsTo("/api/performance/series")).toHaveLength(1));

    const chart = (await screen.findByText("Purchases vs Sales")).closest("[data-slot=card]") as HTMLElement;

    await chooseGranularity("Month");

    expect(within(chart).queryByRole("combobox", { name: "Granularity" })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Granularity" })).toHaveTextContent("Month");
    release();
  });

  it("updates the URL when granularity changes and refetches top customers when the metric changes", async () => {
    const router = renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(callsTo("/api/performance/top-customers")).toHaveLength(1));

    await chooseGranularity("Month");
    await waitFor(() => expect(router.state.location.search.granularity).toBe("month"));

    const customers = (await screen.findByText("Top customers")).closest("[data-slot=card]") as HTMLElement;
    const assets = (await screen.findByText("Top assets")).closest("[data-slot=card]") as HTMLElement;

    await userEvent.click(within(customers).getByRole("radio", { name: "Volume" }));

    await waitFor(() => expect(callsTo("/api/performance/top-customers").length).toBeGreaterThanOrEqual(2));
    expect(callsTo("/api/performance/top-customers").at(-1)?.get("metric")).toBe("volume");
    expect(callsTo("/api/performance/top-assets").at(-1)?.get("metric")).toBe("profit");
    expect(router.state.location.search).not.toHaveProperty("metric");

    await userEvent.click(within(assets).getByRole("radio", { name: "Volume" }));

    await waitFor(() => expect(callsTo("/api/performance/top-assets").length).toBeGreaterThanOrEqual(2));
    expect(callsTo("/api/performance/top-assets").at(-1)?.get("metric")).toBe("volume");
    expect(router.state.location.search).not.toHaveProperty("metric");
  });

  it("opens the New transaction form from the header", async () => {
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    await userEvent.click(await screen.findByRole("button", { name: "New transaction" }));

    expect(await screen.findByRole("dialog", { name: "New transaction" })).toBeInTheDocument();
  });

  it("leaves inventory to its own page", async () => {
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    expect(await screen.findByText("Top assets")).toBeInTheDocument();
    expect(screen.queryByText("Inventory")).not.toBeInTheDocument();
    expect(callsTo("/api/inventory")).toHaveLength(0);
  });

  it("links a game to the transactions with the period and filters", async () => {
    renderPerformance("/performance?granularity=week&customerId=cu1&accountId=a1,a2&gameId=g1,g2");

    const card = (await screen.findByText("Top games")).closest("[data-slot=card]") as HTMLElement;
    const link = await within(card).findByRole("link", { name: /Albion/ });
    const period = callsTo("/api/performance/top-games")[0];

    await waitFor(() => {
      const href = new URL(link.getAttribute("href") ?? "", "http://x");

      expect(href.pathname).toBe("/transactions");
      expect(Object.fromEntries(href.searchParams)).toEqual({
        customerId: "cu1",
        accountId: "a2",
        gameId: "g2",
        from: period?.get("from"),
        to: period?.get("to"),
      });
    });
  });

  it("links a community to the transactions with the period and the current filters", async () => {
    renderPerformance("/performance?customerId=cu1&accountId=a1");

    const card = (await screen.findByText("Top communities")).closest("[data-slot=card]") as HTMLElement;
    const link = await within(card).findByRole("link", { name: /Guild/ });
    const period = callsTo("/api/performance/top-communities")[0];

    await waitFor(() => {
      const href = new URL(link.getAttribute("href") ?? "", "http://x");

      expect(href.pathname).toBe("/transactions");
      expect(Object.fromEntries(href.searchParams)).toEqual({
        customerId: "cu1",
        accountId: "a1",
        communityId: "m1",
        from: period?.get("from"),
        to: period?.get("to"),
      });
    });
  });

  it("sends the community filter to the ranking and toggles its metric on its own", async () => {
    renderPerformance("/performance?communityId=m1,m2&from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(callsTo("/api/performance/top-communities")).toHaveLength(1));

    expect(callsTo("/api/performance/top-communities")[0]?.get("communityId")).toBe("m1,m2");
    expect(callsTo("/api/performance/top-communities")[0]?.get("metric")).toBe("profit");

    const card = (await screen.findByText("Top communities")).closest("[data-slot=card]") as HTMLElement;

    await userEvent.click(within(card).getByRole("radio", { name: "Volume" }));

    await waitFor(() => expect(callsTo("/api/performance/top-communities").at(-1)?.get("metric")).toBe("volume"));
    expect(callsTo("/api/performance/top-customers").at(-1)?.get("metric")).toBe("profit");
  });

  it("keeps the prior ranking and metric visible while an uncached metric loads", async () => {
    const gamesVolume = Promise.withResolvers<unknown>();

    fetcher.mockImplementation(async (path) => {
      const [base, raw] = path.split("?");
      const metric = new URLSearchParams(raw).get("metric");

      if (base === "/api/performance/top-games" && metric === "volume") {
        return gamesVolume.promise;
      }
      if (base === "/api/performance/top-categories" && metric === "volume") {
        return [];
      }

      return responses[base ?? ""] ?? [];
    });

    const router = renderPerformance("/performance?from=2026-11-01&to=2026-11-30");
    const games = (await screen.findByText("Top games")).closest("[data-slot=card]") as HTMLElement;
    const categories = (await screen.findByText("Top categories")).closest("[data-slot=card]") as HTMLElement;

    expect(await within(games).findByRole("link", { name: /Albion.*\+\$90\.00/ })).toBeInTheDocument();
    await userEvent.click(within(games).getByRole("radio", { name: "Volume" }));

    const previous = within(games).getByRole("link", { name: /Albion.*\+\$90\.00/ });
    expect(previous).toHaveAttribute("aria-disabled", "true");
    expect(within(games).getByRole("status")).toHaveTextContent("Showing Profit while updating");
    expect(games.querySelector("[data-slot=skeleton]")).not.toBeInTheDocument();
    expect(within(categories).getByRole("radio", { name: "Profit" })).toBeChecked();
    expect(callsTo("/api/performance/top-categories")).toHaveLength(1);

    gamesVolume.resolve([{ gameId: "g1", name: "Tibia", value: "150.00" }]);

    expect(await within(games).findByRole("link", { name: /^Tibia\s*\$150\.00$/ })).toBeInTheDocument();
    await userEvent.click(within(categories).getByRole("radio", { name: "Volume" }));
    expect(await within(categories).findByText("No sales in this period")).toBeInTheDocument();
    expect(within(games).getByRole("radio", { name: "Volume" })).toBeChecked();
    expect(router.state.location.search).toEqual({ from: "2026-11-01", to: "2026-11-30" });

    await act(() => router.navigate({ to: "/performance", search: { gameId: "g1" } }));

    await waitFor(() => {
      expect(callsTo("/api/performance/top-games").at(-1)?.get("gameId")).toBe("g1");
      expect(callsTo("/api/performance/top-games").at(-1)?.get("metric")).toBe("volume");
      expect(callsTo("/api/performance/top-categories").at(-1)?.get("metric")).toBe("volume");
    });
  });

  it("offers a retry if a ranking fails to update", async () => {
    fetcher.mockImplementation(async (path) => {
      const [base, raw] = path.split("?");
      if (base === "/api/performance/top-games" && new URLSearchParams(raw).get("metric") === "volume") {
        throw new Error("Ranking unavailable");
      }

      return responses[base ?? ""] ?? [];
    });

    renderPerformance("/performance");
    const card = (await screen.findByText("Top games")).closest("[data-slot=card]") as HTMLElement;
    await within(card).findByRole("link", { name: /Albion/ });
    await userEvent.click(within(card).getByRole("radio", { name: "Volume" }));

    expect(await within(card).findByRole("alert")).toHaveTextContent("Could not load this ranking");
    fetcher.mockResolvedValueOnce([{ gameId: "g1", name: "Tibia", value: "150.00" }]);
    await userEvent.click(within(card).getByRole("button", { name: "Try again" }));

    expect(await within(card).findByRole("link", { name: /^Tibia\s*\$150\.00$/ })).toBeInTheDocument();
  });

  it("distinguishes equal asset names and keeps the selected game scope on the asset link", async () => {
    renderPerformance("/performance?gameId=g1,g2&from=2026-11-01&to=2026-11-30&granularity=week&customerId=cu1");

    const first = await screen.findByRole("link", { name: /Sword\s*Tibia/ });
    expect(await screen.findByRole("link", { name: /Sword\s*Albion/ })).toBeInTheDocument();
    const href = new URL(first.getAttribute("href") ?? "", "http://x");

    expect(Object.fromEntries(href.searchParams)).toEqual({
      gameId: "g1,g2",
      customerId: "cu1",
      assetId: "x1",
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("only offers asset drilldowns from the selected scope while rankings refresh", async () => {
    const request = Promise.withResolvers<unknown>();
    const games = Promise.withResolvers<unknown>();
    fetcher.mockImplementation(async (path) => {
      const [base, raw] = path.split("?");

      if (base === "/api/games") {
        return games.promise;
      }
      if (base === "/api/performance/top-assets" && new URLSearchParams(raw).get("gameId") === "g2") {
        return request.promise;
      }

      return responses[base ?? ""] ?? [];
    });

    const router = renderPerformance("/performance");
    expect(await screen.findByRole("link", { name: /Sword\s*Tibia/ })).toBeInTheDocument();
    const card = (await screen.findByText("Top assets")).closest("[data-slot=card]") as HTMLElement;

    await act(() => router.navigate({ to: "/performance", search: { gameId: "g2" } }));

    const previous = within(card).getByRole("link", { name: /Sword\s*Tibia/ });
    expect(previous).toHaveAttribute("aria-disabled", "true");
    expect(previous).not.toHaveAttribute("href");
    await userEvent.click(previous);
    expect(router.state.location.pathname).toBe("/performance");
    expect(card.querySelector("[data-slot=skeleton]")).not.toBeInTheDocument();

    games.resolve(responses["/api/games"]);
    request.resolve([{ assetId: "x2", gameId: "g2", game: "Albion", name: "Sword", category: "Item", value: "30.00" }]);
    const link = await within(card).findByRole("link", { name: /Sword/ });
    const search = new URL(link.getAttribute("href") ?? "", "http://x").searchParams;
    expect(search.get("gameId")).toBe("g2");
    expect(search.get("assetId")).toBe("x2");
  });

  it("links all matching category IDs beyond the manual selector limit", async () => {
    const categoryIds = Array.from({ length: MAX_FILTER_IDS + 1 }, (_, index) => `c${index}`);

    fetcher.mockImplementation(async (path) => {
      const [base] = path.split("?");

      return base === "/api/performance/top-categories"
        ? [{ name: "Item", value: "90.00", categoryIds }]
        : (responses[base ?? ""] ?? []);
    });

    renderPerformance("/performance?from=2026-11-01&to=2026-11-30&gameId=g1,g2");

    const card = (await screen.findByText("Top categories")).closest("[data-slot=card]") as HTMLElement;
    const link = await within(card).findByRole("link", { name: /Item/ });
    const href = new URL(link.getAttribute("href") ?? "", "http://x");

    expect(href.pathname).toBe("/transactions");
    expect(Object.fromEntries(href.searchParams)).toEqual({
      gameId: "g1,g2",
      categoryId: categoryIds.join(","),
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("links a top customer to the transactions with the period and filters", async () => {
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30&gameId=g1");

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
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    const card = async (label: string) =>
      (await screen.findByText(label, { selector: "p" })).closest("[data-slot=card]") as HTMLElement;
    const text = (element: HTMLElement) => element.textContent?.replaceAll("\u00a0", " ");

    await waitFor(async () => expect(text(await card("Purchases"))).toContain("$360.00"));

    expect(text(await card("Sales"))).toContain("$180.00");
    expect(text(await card("Profit"))).toContain("+$60.00");
    expect(text(await card("Transactions"))).toContain("3");
    expect(await screen.findByText("Margin")).toBeInTheDocument();
    expect(await screen.findByText("ROI")).toBeInTheDocument();
    expect(await screen.findByText("Top categories")).toBeInTheDocument();
    expect(await screen.findByText("Top assets")).toBeInTheDocument();
  });

  it("shows the empty state when the period has no transactions", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/performance/summary")
        ? {
            totalPurchases: "0.00",
            totalSales: "0.00",
            realizedProfit: "0.00",
            transactions: 0,
          }
        : (responses[path.split("?")[0] ?? ""] ?? []),
    );

    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    expect((await screen.findAllByText("No activity in this period")).length).toBeGreaterThan(0);
  });

  it("switches the performance copy when Brasil is chosen", async () => {
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    await screen.findByRole("heading", { name: "Performance" });
    await screen.findByText("Purchases vs Sales");

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("heading", { name: "Resultados" })).toBeInTheDocument();
    expect(await screen.findByText("Compras vs vendas")).toBeInTheDocument();
    expect(screen.getByText("Principais ativos")).toBeInTheDocument();
    expect(screen.getByText("Principais jogos")).toBeInTheDocument();
    expect(screen.getByText("Principais categorias")).toBeInTheDocument();
  });
});

describe("StatCard", () => {
  it("shows a loading state without a value", () => {
    const { container } = render(<StatCard label="Profit" icon={TrendingUp} value={null} />);

    expect(container.querySelectorAll("[data-slot=skeleton]")).toHaveLength(1);
  });
});
