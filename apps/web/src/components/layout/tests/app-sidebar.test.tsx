import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { SESSION_QUERY_KEY } from "@/shared/auth/session";
import { filterSearchSchema, performanceSearchSchema } from "@/shared/filters/search";

vi.mock("@/shared/auth/client", () => ({
  authClient: {
    getSession: vi.fn(),
    signOut: vi.fn(),
    changePassword: vi.fn(),
    updateUser: vi.fn(),
  },
}));

function seededClient() {
  const client = new QueryClient();

  client.setQueryData(SESSION_QUERY_KEY, {
    user: { name: "Jonathan Viebrantz", email: "jonathan@mail.com", image: null },
  });

  return client;
}

async function renderSidebar(url = "/performance") {
  const root = createRootRoute({
    component: () => (
      <QueryClientProvider client={seededClient()}>
        <SidebarProvider>
          <AppSidebar />
        </SidebarProvider>
      </QueryClientProvider>
    ),
  });
  const pages = ["/performance", "/transactions", "/inventory", "/customers", "/games"] as const;
  const routeTree = root.addChildren(
    pages.map((path) =>
      createRoute({
        getParentRoute: () => root,
        path,
        validateSearch: path === "/performance" ? performanceSearchSchema : filterSearchSchema,
      }),
    ),
  );
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [url] }) });
  const view = render(<RouterProvider router={router} />);
  await screen.findByRole("link", { name: "Naji" });

  return { router, ...view };
}

describe("AppSidebar", () => {
  it("shows initials and opens the account dialog", async () => {
    await renderSidebar();

    expect(screen.getByText("JV")).toBeInTheDocument();
    expect(screen.getByText("Jonathan Viebrantz")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Jonathan Viebrantz/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Account" }));

    expect(await screen.findByRole("dialog", { name: "Account" })).toBeInTheDocument();
  });

  it("links the brand to the performance", async () => {
    await renderSidebar();

    expect(screen.getByRole("link", { name: "Naji" })).toHaveAttribute("href", "/performance");
  });

  it("switches the nav labels, html lang, and saved locale when Brasil is chosen", async () => {
    await renderSidebar();

    await userEvent.click(screen.getByRole("button", { name: /Jonathan Viebrantz/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Language" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Português (Brasil)" }));

    expect(screen.getByRole("link", { name: "Resultados" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Transações" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("pt-BR");
    expect(localStorage.getItem("naji.locale")).toBe("pt-BR");
  });

  it("lists the pages in order and divides the brand, the pages, and the account menu", async () => {
    const { container } = await renderSidebar();
    const pages = screen
      .getAllByRole("link")
      .map((link) => link.textContent)
      .filter((text) => text && text !== "Naji");
    const parts = [
      ...container.querySelectorAll(
        '[data-sidebar="header"], [data-sidebar="separator"], [data-sidebar="content"], [data-sidebar="footer"]',
      ),
    ].map((part) => part.getAttribute("data-sidebar"));

    expect(pages).toEqual(["Performance", "Transactions", "Inventory", "Customers", "Communities", "Games"]);
    expect(parts).toEqual(["header", "separator", "content", "separator", "footer"]);
  });
  it("carries only Game across operational pages and restores each history entry", async () => {
    const user = userEvent.setup();
    const { router } = await renderSidebar("/performance?gameId=g1,g2&from=2026-11-01&granularity=week&assetId=x1");

    await user.click(screen.getByRole("link", { name: "Transactions" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1,g2" }));
    await router.navigate({ to: "/transactions", search: { gameId: "g1,g2", page: 2, q: "sword" }, replace: true });

    await user.click(screen.getByRole("link", { name: "Inventory" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1,g2" }));

    act(() => router.history.back());
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1,g2", page: 2, q: "sword" }));
    act(() => router.history.back());
    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        gameId: "g1,g2",
        from: "2026-11-01",
        granularity: "week",
        assetId: "x1",
      }),
    );

    act(() => router.history.forward());
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1,g2", page: 2, q: "sword" }));

    await user.click(screen.getByRole("link", { name: "Customers" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/customers"));
    await user.click(screen.getByRole("link", { name: "Inventory" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/inventory"));
    expect(router.state.location.search).toEqual({});
  });
});
