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

import { SidebarProvider } from "@/components/ui/sidebar";
import { StatCard } from "@/components/ui/stat-card";
import { PerformancePage } from "@/features/performance/page";
import { apiFetch } from "@/shared/api/client";
import { performanceSearchSchema } from "@/shared/filters/search";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", () => ({ apiFetch: vi.fn() }));

const fetcher = vi.mocked(apiFetch);

const totals = {
  totalPurchases: "360.00",
  totalSales: "180.00",
  realizedProfit: "60.00",
  balance: "-180.00",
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
        serviceSales: "0.00",
        profit: "0.00",
        cumulativeProfit: "0.00",
        margin: null,
        roi: null,
      },
      {
        start: "2026-11-09",
        purchases: "0.00",
        sales: "180.00",
        serviceSales: "0.00",
        profit: "60.00",
        cumulativeProfit: "60.00",
        margin: "33.33",
        roi: "50.00",
      },
    ],
  },
  "/api/performance/top-customers": [{ customerId: "cu1", name: "Ana", value: "100.00" }],
  "/api/performance/top-communities": [{ communityId: "m1", name: "Guild", value: "70.00" }],
  "/api/games": [
    { id: "g1", name: "RuneScape", createdAt: "2026-11-01T00:00:00Z", referenceId: null },
    { id: "g2", name: "Albion", createdAt: "2026-11-01T00:00:00Z", referenceId: null },
  ],
  "/api/accounts": [
    { id: "a1", gameId: "g1", name: "Knight" },
    { id: "a2", gameId: "g2", name: "Crafter" },
  ],
  "/api/performance/top-assets": [
    {
      assetId: "x1",
      gameId: "g1",
      game: "RuneScape",
      name: "Sword",
      category: "Item",
      value: "60.00",
      profit: "60.00",
    },
    { assetId: "x2", gameId: "g2", game: "Albion", name: "Sword", category: "Item", value: "30.00", profit: "30.00" },
  ],
  "/api/performance/top-games": [{ gameId: "g2", name: "Albion", value: "90.00" }],
  "/api/performance/top-categories": [{ name: "Item", value: "90.00", profit: "90.00", categoryIds: ["c1", "c2"] }],
};

const withServices: Record<string, unknown> = {
  "/api/performance/summary": { ...totals, totalSales: "300.00", realizedProfit: "180.00" },
  "/api/performance/top-services": [
    {
      serviceId: "sv1",
      serviceCategoryId: "sc1",
      gameId: "g1",
      game: "RuneScape",
      name: "Night run",
      category: "Level",
      value: "120.00",
      transactions: 2,
    },
  ],
  "/api/performance/top-service-categories": [{ name: "Level", value: "120.00", serviceCategoryIds: ["sc1", "sc2"] }],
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
  const services = createRoute({
    getParentRoute: () => root,
    path: "/services",
    validateSearch: performanceSearchSchema,
    component: () => null,
  });
  const router = createRouter({
    routeTree: root.addChildren([performance, transactions, services]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
}

async function rankingCard(title: string): Promise<HTMLElement> {
  return (await screen.findByText(title)).closest("[data-slot=card]") as HTMLElement;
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
    await waitFor(() => expect(callsTo("/api/performance/top-services")).toHaveLength(1));
    await waitFor(() => expect(callsTo("/api/performance/top-service-categories")).toHaveLength(1));

    for (const ranking of ["top-customers", "top-assets", "top-games", "top-categories"]) {
      await waitFor(() =>
        expect(callsTo(`/api/performance/${ranking}`).map((params) => params.get("metric"))).toEqual(
          expect.arrayContaining(["profit", "sales"]),
        ),
      );
    }

    expect(Object.fromEntries(callsTo("/api/performance/series")[0] ?? [])).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      granularity: "week",
    });
    expect(
      Object.fromEntries(
        callsTo("/api/performance/top-games").find((params) => params.get("metric") === "profit") ?? [],
      ),
    ).toEqual({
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

    await waitFor(() => expect(callsTo("/api/performance/summary")).toHaveLength(2));

    const params = callsTo("/api/performance/summary")[0];

    expect(params?.get("from")).toMatch(/^\d{4}-\d{2}-01$/);
    expect(params?.get("to")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(within(await rankingCard("Top customers")).getByRole("radio", { name: "Profit" })).toBeChecked();
    expect(within(await rankingCard("Top assets")).getByRole("radio", { name: "Profit" })).toBeChecked();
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

    const chart = (await screen.findByText("Purchases and sales")).closest("[data-slot=card]") as HTMLElement;

    await chooseGranularity("Month");

    expect(within(chart).queryByRole("combobox", { name: "Granularity" })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Granularity" })).toHaveTextContent("Month");
    release();
  });

  it("updates the URL when granularity changes and shows a prefetched metric without loading", async () => {
    fetcher.mockImplementation(async (path) => {
      const [base, raw] = path.split("?");

      if (base === "/api/performance/top-customers" && new URLSearchParams(raw).get("metric") === "sales") {
        return [{ customerId: "cu1", name: "Ana", value: "300.00", transactions: 2 }];
      }

      return responses[base ?? ""] ?? [];
    });

    const router = renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    await chooseGranularity("Month");
    await waitFor(() => expect(router.state.location.search.granularity).toBe("month"));

    const customers = await rankingCard("Top customers");

    expect(await within(customers).findByRole("link", { name: /Ana.*\+\$100\.00/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(callsTo("/api/performance/top-customers").map((params) => params.get("metric"))).toContain("sales"),
    );

    await userEvent.click(within(customers).getByRole("radio", { name: "Sales" }));

    expect(within(customers).getByRole("link", { name: /^Ana\s*\$300\.00$/ })).toBeInTheDocument();
    expect(customers.querySelector("[data-slot=skeleton]")).not.toBeInTheDocument();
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

  it("switches the game and asset metrics independently and keeps the asset metric across the subject", async () => {
    const gamesSales = Promise.withResolvers<unknown>();

    fetcher.mockImplementation(async (path) => {
      const [base, raw] = path.split("?");
      const metric = new URLSearchParams(raw).get("metric");

      if (base === "/api/performance/top-games" && metric === "sales") {
        return gamesSales.promise;
      }
      if (base === "/api/performance/top-categories" && metric === "sales") {
        return [];
      }

      return responses[base ?? ""] ?? [];
    });

    const router = renderPerformance("/performance?from=2026-11-01&to=2026-11-30");
    const games = (await screen.findByText("Top games")).closest("[data-slot=card]") as HTMLElement;
    const assets = (await screen.findByText("Top assets")).closest("[data-slot=card]") as HTMLElement;

    expect(await within(games).findByRole("link", { name: /Albion.*\+\$90\.00/ })).toBeInTheDocument();
    await userEvent.click(within(games).getByRole("radio", { name: "Sales" }));

    expect(within(games).queryByRole("link")).not.toBeInTheDocument();
    expect(within(assets).getByRole("radio", { name: "Profit" })).toBeChecked();

    gamesSales.resolve([{ gameId: "g1", name: "RuneScape", value: "150.00" }]);

    expect(await within(games).findByRole("link", { name: /^RuneScape\s*\$150\.00$/ })).toBeInTheDocument();
    await userEvent.click(within(assets).getByRole("radio", { name: "Sales" }));
    await waitFor(() => expect(callsTo("/api/performance/top-assets").at(-1)?.get("metric")).toBe("sales"));
    await userEvent.click(within(assets).getByRole("radio", { name: "Categories" }));

    expect(await within(assets).findByText("No sales in this period")).toBeInTheDocument();
    expect(within(assets).getByText("Top assets")).toBeInTheDocument();
    expect(callsTo("/api/performance/top-categories").at(-1)?.get("metric")).toBe("sales");
    expect(within(games).getByRole("radio", { name: "Sales" })).toBeChecked();
    expect(router.state.location.search).toEqual({ from: "2026-11-01", to: "2026-11-30" });

    await act(() => router.navigate({ to: "/performance", search: { gameId: "g1" } }));

    await waitFor(() => {
      expect(callsTo("/api/performance/top-games").at(-1)?.get("gameId")).toBe("g1");
      expect(callsTo("/api/performance/top-games").at(-1)?.get("metric")).toBe("sales");
      expect(
        callsTo("/api/performance/top-categories").some(
          (params) => params.get("gameId") === "g1" && params.get("metric") === "sales",
        ),
      ).toBe(true);
    });
    expect(within(await rankingCard("Top assets")).getByRole("radio", { name: "Sales" })).toBeChecked();
  });

  it("distinguishes equal asset names and keeps the selected game scope on the asset link", async () => {
    renderPerformance("/performance?gameId=g1,g2&from=2026-11-01&to=2026-11-30&granularity=week&customerId=cu1");

    const first = await screen.findByRole("link", { name: /Sword\s*RuneScape/ });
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

  it("links all matching category IDs beyond the manual selector limit", async () => {
    const categoryIds = Array.from({ length: MAX_FILTER_IDS + 1 }, (_, index) => `c${index}`);

    fetcher.mockImplementation(async (path) => {
      const [base] = path.split("?");

      return base === "/api/performance/top-categories"
        ? [{ name: "Item", value: "90.00", profit: "90.00", categoryIds }]
        : (responses[base ?? ""] ?? []);
    });

    renderPerformance("/performance?from=2026-11-01&to=2026-11-30&gameId=g1,g2");

    const card = (await screen.findByText("Top assets")).closest("[data-slot=card]") as HTMLElement;

    await userEvent.click(within(card).getByRole("radio", { name: "Categories" }));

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

  it("switches the customers ranking to communities and links one with the period and filters", async () => {
    renderPerformance("/performance?customerId=cu1&accountId=a1");

    const card = (await screen.findByText("Top customers")).closest("[data-slot=card]") as HTMLElement;

    await userEvent.click(within(card).getByRole("radio", { name: "Communities" }));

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

  it("sends the community filter to the communities ranking and shares the customers metric", async () => {
    renderPerformance("/performance?communityId=m1,m2&from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(callsTo("/api/performance/top-communities").length).toBeGreaterThan(0));

    expect(callsTo("/api/performance/top-communities")[0]?.get("communityId")).toBe("m1,m2");

    const card = (await screen.findByText("Top customers")).closest("[data-slot=card]") as HTMLElement;

    await userEvent.click(within(card).getByRole("radio", { name: "Communities" }));
    await userEvent.click(within(card).getByRole("radio", { name: "Sales" }));

    await waitFor(() => expect(callsTo("/api/performance/top-communities").at(-1)?.get("metric")).toBe("sales"));
    expect(callsTo("/api/performance/top-customers").at(-1)?.get("metric")).toBe("sales");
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
    expect(text(await card("Balance"))).toMatch(/180\.00/);
    expect(screen.queryByText("Transactions", { selector: "p" })).not.toBeInTheDocument();
    expect(await screen.findByText("Purchases and sales")).toBeInTheDocument();
    expect(await screen.findByText("Cumulative profit")).toBeInTheDocument();
    expect(await screen.findByText("Top games")).toBeInTheDocument();
    expect(await screen.findByText("Top assets")).toBeInTheDocument();
    expect(await screen.findByText("Top services")).toBeInTheDocument();
  });

  it("compares each indicator with the previous period under the same filters", async () => {
    const base = fetcher.getMockImplementation();

    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/performance/summary") && path.includes("from=2026-10-01")
        ? { totalPurchases: "300.00", totalSales: "200.00", realizedProfit: "-40.00", balance: "-100.00" }
        : base?.(path),
    );
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30&gameId=g1");

    const card = async (label: string) =>
      (await screen.findByText(label, { selector: "p" })).closest("[data-slot=card]") as HTMLElement;

    await waitFor(async () => expect(await card("Purchases")).toHaveTextContent("Up20%vs. Oct 1–31"));

    expect(await card("Sales")).toHaveTextContent("Down10%vs. Oct 1–31");
    expect(await card("Profit")).toHaveTextContent("Up$100.00vs. Oct 1–31");
    expect(await card("Balance")).toHaveTextContent("Down$80.00vs. Oct 1–31");
    expect(within(await card("Purchases")).getByText("20%")).not.toHaveClass("text-profit");
    expect(within(await card("Sales")).getByText("10%")).toHaveClass("text-loss");
    expect(callsTo("/api/performance/summary").map((params) => params.get("gameId"))).toEqual(["g1", "g1"]);
  });

  it("ranks assets by ROI with the profit beside it", async () => {
    const base = fetcher.getMockImplementation();

    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/performance/top-assets") && path.includes("metric=roi")
        ? [
            {
              assetId: "x1",
              gameId: "g1",
              game: "RuneScape",
              name: "Ring",
              category: "Item",
              value: "83.33",
              profit: "700.00",
            },
          ]
        : base?.(path),
    );
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30&gameId=g1");

    const assets = await rankingCard("Top assets");

    await userEvent.click(within(assets).getByRole("radio", { name: "ROI" }));

    expect(await within(assets).findByRole("link", { name: /Ring.*\+\$700\.00\s*83\.33%/ })).toBeInTheDocument();
    expect(within(await rankingCard("Top games")).queryByRole("radio", { name: "ROI" })).not.toBeInTheDocument();
    expect(within(await rankingCard("Top customers")).queryByRole("radio", { name: "ROI" })).not.toBeInTheDocument();
  });

  it("says an empty ROI ranking lacks sales with cost instead of sales", async () => {
    const base = fetcher.getMockImplementation();

    fetcher.mockImplementation(async (path) => (path.includes("metric=roi") ? [] : base?.(path)));
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30&gameId=g1");

    const assets = await rankingCard("Top assets");

    await userEvent.click(within(assets).getByRole("radio", { name: "ROI" }));

    expect(await within(assets).findByText("No asset sales with cost in this period")).toBeInTheDocument();
    expect(within(assets).queryByText("No sales in this period")).not.toBeInTheDocument();
  });

  it("ranks services and their categories in green", async () => {
    const base = fetcher.getMockImplementation();

    fetcher.mockImplementation(async (path) => withServices[path.split("?")[0] ?? ""] ?? base?.(path));
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30&gameId=g1&customerId=cu1&serviceCategoryId=sc1");

    const ranking = (await screen.findByText("Top services")).closest("[data-slot=card]") as HTMLElement;
    const service = await within(ranking).findByRole("link", { name: /Night run/ });
    const search = (link: HTMLElement) => new URL(link.getAttribute("href") ?? "", "http://x");

    expect(service).toHaveTextContent("Level · 2 completed");
    expect(service).toHaveTextContent("+$120.00");
    expect(Object.fromEntries(search(service).searchParams)).toEqual({
      gameId: "g1",
      customerId: "cu1",
      recordKind: "SERVICE",
      serviceCategoryId: "sc1",
      q: "Night run",
      from: "2026-11-01",
      to: "2026-11-30",
    });

    await userEvent.click(within(ranking).getByRole("radio", { name: "Categories" }));

    const category = await within(ranking).findByRole("link", { name: /Level\s*\+\$120\.00/ });

    expect(within(ranking).getByText("Top services")).toBeInTheDocument();
    expect(search(category).searchParams.get("serviceCategoryId")).toBe("sc1,sc2");
    expect(search(category).searchParams.get("recordKind")).toBe("SERVICE");
    expect(callsTo("/api/performance/summary")[0]?.get("serviceCategoryId")).toBe("sc1");
  });

  it("shows the empty state when the period has no transactions", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/performance/summary")
        ? {
            totalPurchases: "0.00",
            totalSales: "0.00",
            realizedProfit: "0.00",
            balance: "0.00",
          }
        : (responses[path.split("?")[0] ?? ""] ?? []),
    );

    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    expect((await screen.findAllByText("No activity in this period")).length).toBeGreaterThan(0);
  });

  it("switches the performance copy when Brasil is chosen", async () => {
    renderPerformance("/performance?from=2026-11-01&to=2026-11-30");

    await screen.findByRole("heading", { name: "Performance" });
    await screen.findByText("Purchases and sales");

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("heading", { name: "Resultados" })).toBeInTheDocument();
    expect(await screen.findByText("Compras e vendas")).toBeInTheDocument();
    expect(screen.getByText("Principais ativos")).toBeInTheDocument();
    expect(screen.getByText("Principais jogos")).toBeInTheDocument();
    expect(screen.getByText("Saldo")).toBeInTheDocument();
    expect(screen.getAllByRole("radio", { name: "Vendas" })).toHaveLength(3);
  });
});

describe("StatCard", () => {
  it("shows a loading state without a value", () => {
    const { container } = render(<StatCard label="Profit" icon={TrendingUp} value={undefined} />);

    expect(container.querySelectorAll("[data-slot=skeleton]")).toHaveLength(1);
  });

  it("shows a zero as a value instead of loading", () => {
    const { container } = render(<StatCard label="Canceled" icon={TrendingUp} value={0} />);

    expect(container.querySelectorAll("[data-slot=skeleton]")).toHaveLength(0);
    expect(container).toHaveTextContent("0");
  });
});
