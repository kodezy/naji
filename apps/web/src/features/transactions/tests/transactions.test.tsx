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
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransactionsPage } from "../pages/transactions";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const emptyPage = { items: [], page: 1, pageSize: 25, total: 0 };
const fetcher = vi.mocked(apiFetch);

function renderPage(url: string) {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: () => (
      <SidebarProvider>
        <TransactionsPage />
      </SidebarProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
}

function transactionCalls(): string[] {
  return fetcher.mock.calls.map(([path]) => path).filter((path) => path.startsWith("/api/transactions"));
}

describe("TransactionsPage", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path) => (path.startsWith("/api/transactions") ? emptyPage : []));
  });

  it("puts the game selector between search and period", async () => {
    renderPage("/");

    const search = await screen.findByRole("searchbox", { name: "Search transactions" });
    const game = screen.getByRole("combobox", { name: "Game" });
    const period = screen.getByRole("button", { name: "Period" });

    expect(search.compareDocumentPosition(game) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(game.compareDocumentPosition(period) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sorts through the URL, the API, and back to page one", async () => {
    const router = renderPage("/?page=3");

    await waitFor(() => expect(transactionCalls()).toHaveLength(1));
    expect(new URLSearchParams(transactionCalls()[0]?.split("?")[1]).has("sort")).toBe(false);

    await userEvent.click(within(await screen.findByRole("columnheader", { name: "Total" })).getByRole("button"));

    await waitFor(() => expect(router.state.location.search).toMatchObject({ sort: "total", order: "desc" }));
    expect(router.state.location.search).not.toHaveProperty("page");

    const params = new URLSearchParams(transactionCalls().at(-1)?.split("?")[1]);

    expect(params.get("sort")).toBe("total");
    expect(params.get("order")).toBe("desc");
    expect(params.get("page")).toBe("1");
    expect(screen.getByRole("columnheader", { name: "Total" })).toHaveAttribute("aria-sort", "descending");
  });

  it.each([
    ["unsupported=legacy", null],
    ["serverId=s1,s2", "s1,s2"],
  ])("opens a linked row with %s", async (filter, serverIds) => {
    const item = {
      id: "t1",
      recordKind: "ASSET",
      type: "SELL",
      gameId: "g",
      accountId: "a",
      assetId: "x",
      serverId: null,
      customerId: null,
      quantity: 2,
      total: "180.00",
      unitPrice: "90.00",
      occurredOn: "2026-11-30T00:00",
      description: "Paid in gold",
      costOfSale: "120.00",
      profit: "60.00",
      createdAt: "2026-12-01T10:00:00.000Z",
      asset: { id: "x", name: "Mithril Sword" },
      account: { id: "a", name: "Main" },
      server: null,
      customer: null,
      media: [],
    };

    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions") ? { items: [item], page: 1, pageSize: 25, total: 1 } : [],
    );

    const router = renderPage(`/?expanded=t1&${filter}`);

    expect(await screen.findByText("Paid in gold")).toBeInTheDocument();
    const params = new URLSearchParams(transactionCalls().at(-1)?.split("?")[1]);
    expect(params.get("serverId")).toBe(serverIds);
    expect(params.has("unsupported")).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Hide details of Sell Mithril Sword" }));

    expect(router.state.location.search).toMatchObject({ expanded: "t1" });
    expect(screen.queryByText("Paid in gold")).not.toBeInTheDocument();
    expect(transactionCalls().every((path) => !path.includes("expanded"))).toBe(true);
  });

  describe("linked transaction location", () => {
    const item = {
      id: "older",
      recordKind: "ASSET",
      type: "BUY",
      gameId: "g1",
      accountId: null,
      assetId: "x",
      serverId: null,
      customerId: "cu1",
      quantity: 2,
      total: "180.00",
      unitPrice: "90.00",
      occurredOn: "2026-11-01T00:00",
      description: "Original shipment",
      costOfSale: null,
      profit: null,
      createdAt: "2026-12-01T10:00:00.000Z",
      asset: { id: "x", name: "Sword" },
      account: null,
      server: null,
      customer: { id: "cu1", name: "Ana" },
      media: [],
    };

    function mockRows() {
      fetcher.mockImplementation(async (path) => {
        if (!path.startsWith("/api/transactions?")) {
          return [];
        }

        const params = new URLSearchParams(path.split("?")[1]);
        return {
          items: [item, { ...item, id: "second", asset: { id: "y", name: "Bow" }, description: "Second shipment" }],
          page: Number(params.get("page")),
          pageSize: Number(params.get("pageSize")),
          total: 32,
        };
      });
    }

    it.each([
      ["Game", "game"],
      ["Account", "account"],
      ["Server", "server"],
    ])("cycles %s and clears the page, selection, and details while retaining filters", async (name, key) => {
      mockRows();
      const filters = "customerId=cu1&from=2026-11-01&to=2026-11-30&q=shipment&pageSize=10";
      const router = renderPage(`/?${filters}&page=2&expanded=older`);

      await screen.findByText("Original shipment");
      await userEvent.click(screen.getByRole("checkbox", { name: /Buy Sword/ }));
      expect(screen.getByRole("checkbox", { name: /Buy Sword/ })).toBeChecked();

      const header = screen.getByRole("columnheader", { name });
      const sortButton = within(header).getByRole("button");

      for (const [index, order] of ["asc", "desc", undefined].entries()) {
        await userEvent.click(sortButton);
        await waitFor(() => expect(transactionCalls()).toHaveLength(index + 2));
        expect(router.state.location.search).toEqual({
          ...Object.fromEntries(new URLSearchParams(filters)),
          pageSize: 10,
          ...(order ? { sort: key, order } : {}),
        });
        expect(Object.fromEntries(new URLSearchParams(transactionCalls().at(-1)?.split("?")[1]))).toEqual({
          ...Object.fromEntries(new URLSearchParams(filters)),
          page: "1",
          ...(order ? { sort: key, order } : {}),
        });
        expect(header).toHaveAttribute(
          "aria-sort",
          order === "asc" ? "ascending" : order === "desc" ? "descending" : "none",
        );
        expect(screen.getByRole("checkbox", { name: /Buy Sword/ })).not.toBeChecked();
        expect(screen.queryByText("Original shipment")).not.toBeInTheDocument();
      }

      expect(screen.getByRole("columnheader", { name: "Date" })).toHaveAttribute("aria-sort", "descending");
    });

    it("uses the natural order of a shared text sort for the header, list, and locator", async () => {
      mockLocation(async () => ({ page: 2 }));
      renderPage("/?expanded=older&sort=account&pageSize=10");

      await screen.findByText("Original shipment");
      expect(screen.getByRole("columnheader", { name: "Account" })).toHaveAttribute("aria-sort", "ascending");
      const calls = transactionCalls();

      expect(calls).toHaveLength(3);
      expect(calls.some((path) => path.includes("/location?"))).toBe(true);
      for (const path of calls) {
        const params = new URLSearchParams(path.split("?")[1]);

        expect(params.get("sort")).toBe("account");
        expect(params.get("order")).toBe("asc");
      }
    });

    it("toggles rows independently with the keyboard and pointer without changing the URL or selection", async () => {
      using scroll = vi.spyOn(Element.prototype, "scrollIntoView");
      mockRows();
      const router = renderPage("/?page=1&pageSize=10");
      const sword = await screen.findByRole("button", { name: "Show details of Buy Sword" });
      const checkbox = screen.getByRole("checkbox", { name: /Buy Sword/ });

      await userEvent.click(checkbox);
      sword.focus();
      await userEvent.keyboard("{Enter}");
      expect(sword).toHaveFocus();
      expect(sword).toHaveAttribute("aria-expanded", "true");

      await userEvent.click(screen.getByText("Bow"));
      expect(screen.getByText("Original shipment")).toBeInTheDocument();
      expect(screen.getByText("Second shipment")).toBeInTheDocument();
      expect(router.state.location.search).toEqual({ page: 1, pageSize: 10 });

      sword.focus();
      await userEvent.keyboard(" ");
      expect(sword).toHaveFocus();
      expect(screen.queryByText("Original shipment")).not.toBeInTheDocument();
      expect(screen.getByText("Second shipment")).toBeInTheDocument();
      expect(checkbox).toBeChecked();

      await userEvent.click(screen.getByRole("button", { name: "Hide details of Buy Bow" }));
      expect(router.state.location.search).toEqual({ page: 1, pageSize: 10 });
      expect(router.history.length).toBe(1);
      expect(transactionCalls()).toHaveLength(1);
      expect(scroll).not.toHaveBeenCalled();

      await userEvent.click(sword);
      await userEvent.click(screen.getByRole("button", { name: "Next page" }));
      await waitFor(() => expect(router.state.location.search).toEqual({ page: 2, pageSize: 10 }));
      expect(screen.queryByText("Original shipment")).not.toBeInTheDocument();

      router.history.back();
      await waitFor(() => expect(router.state.location.search).toEqual({ page: 1, pageSize: 10 }));
      expect(screen.queryByText("Original shipment")).not.toBeInTheDocument();
    });

    it("opens matching rows from a multi-row link and keeps manual changes local", async () => {
      using scroll = vi.spyOn(Element.prototype, "scrollIntoView");
      mockRows();
      const router = renderPage("/?page=2&pageSize=10&expanded=second,,absent,older,second");

      expect(await screen.findAllByRole("button", { name: /Hide details of Buy/ })).toEqual([
        screen.getByRole("button", { name: "Hide details of Buy Sword" }),
        screen.getByRole("button", { name: "Hide details of Buy Bow" }),
      ]);
      expect(scroll).not.toHaveBeenCalled();
      expect(transactionCalls()).toHaveLength(1);

      await userEvent.click(screen.getByRole("button", { name: "Hide details of Buy Bow" }));
      expect(screen.queryByText("Second shipment")).not.toBeInTheDocument();
      expect(screen.getByText("Original shipment")).toBeInTheDocument();
      expect(router.state.location.search).toEqual({ page: 2, pageSize: 10, expanded: "second,,absent,older,second" });

      await userEvent.click(screen.getByRole("button", { name: "Next page" }));
      await waitFor(() => expect(router.state.location.search).toEqual({ page: 3, pageSize: 10 }));
      expect(screen.queryByText("Original shipment")).not.toBeInTheDocument();
    });

    function mockLocation(locate: () => Promise<{ page: number }>) {
      fetcher.mockImplementation(async (path) => {
        if (path.startsWith("/api/transactions/older/location")) {
          return locate();
        }

        if (!path.startsWith("/api/transactions?")) {
          return [];
        }

        const page = Number(new URLSearchParams(path.split("?")[1]).get("page"));
        return { items: page === 2 ? [item] : [{ ...item, id: "newer" }], page, pageSize: 10, total: 11 };
      });
    }

    it("reveals the linked row on the located page and keeps its filters", async () => {
      using scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");

      mockLocation(async () => ({ page: 2 }));
      const filters = "expanded=older&customerId=cu1&gameId=g1&from=2026-11-01&pageSize=10";
      const router = renderPage(`/?${filters}`);

      const details = await screen.findByText("Original shipment");
      await waitFor(() => expect(scrollIntoView.mock.contexts).toContain(details.closest("tr")));
      expect(router.state.location.search).toMatchObject({
        expanded: "older",
        customerId: "cu1",
        gameId: "g1",
        from: "2026-11-01",
        pageSize: 10,
        page: 2,
      });
      expect(router.history.length).toBe(1);
      const locate = transactionCalls().find((path) => path.includes("/location?"));
      expect(Object.fromEntries(new URLSearchParams(locate?.split("?")[1]))).toEqual({
        customerId: "cu1",
        gameId: "g1",
        from: "2026-11-01",
        pageSize: "10",
      });

      scrollIntoView.mockClear();
      await userEvent.click(screen.getByRole("button", { name: "Hide details of Buy Sword" }));
      await userEvent.click(await screen.findByRole("button", { name: "Show details of Buy Sword" }));

      expect(await screen.findByText("Original shipment")).toBeInTheDocument();
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("keeps an explicit page and reports a missing row without locating it", async () => {
      mockLocation(async () => ({ page: 2 }));
      renderPage("/?expanded=older&page=1");

      expect(await screen.findByText("The linked transaction is unavailable in this view.")).toBeInTheDocument();
      expect(transactionCalls().some((path) => path.includes("/location?"))).toBe(false);
    });

    it("reports removed transactions without retrying", async () => {
      const locate = vi.fn(async () => {
        throw new ApiRequestError(404, { code: "NOT_FOUND", message: "Not found" });
      });
      mockLocation(locate);
      renderPage("/?expanded=older");

      expect(await screen.findByText("The linked transaction is unavailable in this view.")).toBeInTheDocument();
      expect(locate).toHaveBeenCalledTimes(1);
    });

    it("retries a failed location request on demand", async () => {
      const locate = vi
        .fn<() => Promise<{ page: number }>>()
        .mockRejectedValueOnce(new Error("Offline"))
        .mockResolvedValueOnce({ page: 2 });
      mockLocation(locate);
      renderPage("/?expanded=older");

      expect(await screen.findByText("Could not locate the linked transaction.")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Try again" }));
      expect(await screen.findByText("Original shipment")).toBeInTheDocument();
      expect(locate).toHaveBeenCalledTimes(2);
    });

    it("ignores an in-flight location when the user changes the page", async () => {
      const pending = Promise.withResolvers<{ page: number }>();
      mockLocation(() => pending.promise);
      const router = renderPage("/?expanded=older&pageSize=10");

      await waitFor(() => expect(transactionCalls().some((path) => path.includes("/location?"))).toBe(true));
      await userEvent.click(screen.getByRole("button", { name: "Next page" }));
      await waitFor(() => expect(router.state.location.search).toEqual({ page: 2, pageSize: 10 }));
      pending.resolve({ page: 4 });
      expect(screen.queryByText("Original shipment")).not.toBeInTheDocument();
      expect(router.state.location.search).toEqual({ page: 2, pageSize: 10 });
    });
  });

  describe("selection", () => {
    const sale = (id: string, name: string) => ({
      id,
      recordKind: "ASSET",
      type: "SELL",
      gameId: "g",
      accountId: "a",
      assetId: "x",
      serverId: null,
      customerId: null,
      quantity: 2,
      total: "180.00",
      unitPrice: "90.00",
      occurredOn: "2026-11-30T00:00",
      description: null,
      costOfSale: "120.00",
      profit: "60.00",
      createdAt: "2026-12-01T10:00:00.000Z",
      asset: { id: "x", name },
      account: { id: "a", name: "Main" },
      server: null,
      customer: null,
      media: [],
    });
    const items = [sale("t1", "Sword"), sale("t2", "Shield")];

    beforeEach(() => {
      fetcher.mockImplementation(async (path, init) => {
        if (init?.method === "POST") {
          return undefined;
        }

        return path.startsWith("/api/transactions") ? { items, page: 1, pageSize: 25, total: 2 } : [];
      });
    });

    it("selects the page, deletes all of it with one request, and clears the selection", async () => {
      renderPage("/");

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select all transactions on this page" }));

      expect(screen.getByText("2 selected")).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Delete transactions" }));
      await userEvent.click(
        within(await screen.findByRole("alertdialog", { name: "Delete 2 transactions?" })).getByRole("button", {
          name: "Delete",
        }),
      );

      await waitFor(() => expect(fetcher).toHaveBeenCalledWith("/api/transactions/bulk-delete", expect.anything()));

      const call = fetcher.mock.calls.find(([path]) => path === "/api/transactions/bulk-delete");

      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ ids: ["t1", "t2"] });
      await waitFor(() => expect(screen.queryByText("2 selected")).not.toBeInTheDocument());
    });

    it("clears the selection when the page changes", async () => {
      renderPage("/");

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select Sell Sword" }));

      expect(screen.getByText("1 selected")).toBeInTheDocument();

      await userEvent.click(within(screen.getByRole("columnheader", { name: "Total" })).getByRole("button"));

      await waitFor(() => expect(screen.queryByText("1 selected")).not.toBeInTheDocument());
    });
  });

  it("restores the sort from a shared link", async () => {
    renderPage("/?sort=customer&order=asc");

    expect(await screen.findByRole("columnheader", { name: "Customer" })).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("columnheader", { name: "Date" })).toHaveAttribute("aria-sort", "none");

    const params = new URLSearchParams(transactionCalls()[0]?.split("?")[1]);

    expect(params.get("sort")).toBe("customer");
  });

  it("ignores a sort and a page size the API would refuse", async () => {
    renderPage("/?sort=unknown&order=asc&pageSize=500");

    expect(await screen.findByRole("columnheader", { name: "Date" })).toHaveAttribute("aria-sort", "descending");

    const params = new URLSearchParams(transactionCalls()[0]?.split("?")[1]);

    expect(params.has("sort")).toBe(false);
    expect(params.get("pageSize")).toBe("25");
  });

  it("sends the page and search from the URL to the API", async () => {
    renderPage("/?page=2&q=sword&gameId=g1&from=2026-11-01&to=2026-11-30");

    await waitFor(() => expect(transactionCalls()).toHaveLength(1));

    const params = new URLSearchParams(transactionCalls()[0]?.split("?")[1]);

    expect(Object.fromEntries(params)).toEqual({
      page: "2",
      pageSize: "25",
      q: "sword",
      gameId: "g1",
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("applies the search to the URL after the debounce", async () => {
    const router = renderPage("/");

    await userEvent.type(await screen.findByRole("searchbox", { name: "Search transactions" }), "gold");

    await waitFor(() => expect(router.state.location.search).toEqual({ q: "gold" }), { timeout: 2000 });
  });

  it("shows the no-results state when filters are active and nothing matches", async () => {
    renderPage("/?q=nothing");

    expect(await screen.findByText("No transactions match these filters")).toBeInTheDocument();
  });

  it("clears the search text too from the no-results state", async () => {
    const router = renderPage("/?q=nothing");

    await userEvent.click(await screen.findByRole("button", { name: "Clear filters" }));

    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(await screen.findByText("No transactions yet")).toBeInTheDocument();
  });
});

describe("TransactionsPage with services", () => {
  const fightCaves = {
    id: "svc1",
    recordKind: "SERVICE",
    gameId: "g1",
    accountId: null,
    serverId: null,
    customerId: null,
    serviceId: "sv1",
    serviceCategoryId: "sc1",
    serviceCategory: { id: "sc1", name: "Minigame", icon: "tag" },
    name: "Fight Caves run",
    status: "COMPLETED",
    pricing: "FIXED",
    price: "80.00",
    billableMinutes: null,
    startedAt: "2026-11-30T22:00",
    completedAt: "2026-12-01T01:00",
    occurredOn: "2026-12-01T01:00",
    calculatedTotal: "80.00",
    total: "80.00",
    profit: "80.00",
    description: "Night run",
    createdAt: "2026-12-01T10:00:00.000Z",
    account: null,
    server: null,
    customer: null,
    media: [],
  };

  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions") ? { items: [fightCaves], page: 1, pageSize: 25, total: 1 } : [],
    );
  });

  it("asks for both kinds by default and shows a service among the rows", async () => {
    renderPage("/");

    expect(await screen.findByText("Fight Caves run")).toBeInTheDocument();
    expect(new URLSearchParams(transactionCalls()[0]?.split("?")[1]).has("recordKind")).toBe(false);
  });

  it("sends the kind from the URL", async () => {
    renderPage("/?recordKind=SERVICE");

    await screen.findByText("Fight Caves run");

    expect(new URLSearchParams(transactionCalls()[0]?.split("?")[1]).get("recordKind")).toBe("SERVICE");
  });

  it("filters by service category, kept apart from the asset category", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path.startsWith("/api/transactions")) {
        return emptyPage;
      }

      return path === "/api/service-categories"
        ? [{ id: "sc1", gameId: "g1", name: "Quest", icon: "tag", referenceId: null }]
        : [];
    });

    const router = renderPage("/?gameId=g1");

    await userEvent.click(await screen.findByRole("button", { name: /Filters/ }));

    expect(await screen.findByRole("combobox", { name: "Category" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Service category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Quest" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1", serviceCategoryId: "sc1" }));
    await waitFor(() =>
      expect(new URLSearchParams(transactionCalls().at(-1)?.split("?")[1]).get("serviceCategoryId")).toBe("sc1"),
    );
  });

  it("filters by kind through the secondary filters, resets the page and shows a chip", async () => {
    const router = renderPage("/?page=2");

    await userEvent.click(await screen.findByRole("button", { name: /Filters/ }));
    await userEvent.click(await screen.findByRole("combobox", { name: "Type" }));
    await userEvent.click(await screen.findByRole("option", { name: "Services" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ recordKind: "SERVICE" }));
    await waitFor(() =>
      expect(new URLSearchParams(transactionCalls().at(-1)?.split("?")[1]).get("recordKind")).toBe("SERVICE"),
    );
    expect(new URLSearchParams(transactionCalls().at(-1)?.split("?")[1]).get("page")).toBe("1");
    expect(screen.getByRole("button", { name: "Remove Type Services" })).toBeInTheDocument();
  });

  it("clears the kind with Clear filters", async () => {
    const router = renderPage("/?recordKind=SERVICE&from=2026-11-01");

    await screen.findByText("Fight Caves run");
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    await waitFor(() => expect(router.state.location.search).toEqual({}));
  });

  it("expands a linked service with its details", async () => {
    renderPage("/?expanded=svc1");

    expect(await screen.findByText("Night run")).toBeInTheDocument();
    expect(screen.getByText("Pricing", { selector: "dt" })).toBeInTheDocument();
  });
});
