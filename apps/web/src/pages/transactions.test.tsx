import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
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
