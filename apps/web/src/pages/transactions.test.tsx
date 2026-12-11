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

import { TransactionsPage } from "./transactions";
import { SidebarProvider } from "@/components/ui/sidebar";
import { apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";

vi.mock("@/shared/api/client", () => ({ apiFetch: vi.fn() }));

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

  it("starts the toolbar with the search, before the period", async () => {
    renderPage("/");

    const search = await screen.findByRole("searchbox", { name: "Search transactions" });
    const period = screen.getByRole("button", { name: "Period" });

    expect(search.compareDocumentPosition(period) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
      asset: { id: "x", name: "Magic Sword" },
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

    await userEvent.click(screen.getByRole("button", { name: "Hide details of Sell Magic Sword" }));

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty("expanded"));
    expect(screen.queryByText("Paid in gold")).not.toBeInTheDocument();
    expect(transactionCalls().every((path) => !path.includes("expanded"))).toBe(true);
  });

  describe("selection", () => {
    const sale = (id: string, name: string) => ({
      id,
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
      expect(screen.queryByRole("searchbox", { name: "Search transactions" })).not.toBeInTheDocument();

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
