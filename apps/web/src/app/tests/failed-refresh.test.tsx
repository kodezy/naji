import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GamesPage } from "@/features/catalog/games/games-page";
import { CommunitiesPage } from "@/features/communities/communities-page";
import { CustomersPage } from "@/features/customers/customers-page";
import { InventoryPage } from "@/features/inventory/inventory-page";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);
const tibia = { id: "g1", name: "Tibia", createdAt: "2026-11-01T00:00:00Z", referenceId: null };

function renderPage(Page: React.ComponentType) {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: () => (
      <SidebarProvider>
        <TooltipProvider>
          <Page />
        </TooltipProvider>
      </SidebarProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return queryClient;
}

async function failRefresh(queryClient: QueryClient) {
  fetcher.mockRejectedValue(new ApiRequestError(429, { code: "RATE_LIMITED", message: "Too many requests" }));
  await act(async () => {
    await queryClient.invalidateQueries();
    await new Promise((rendered) => setTimeout(rendered));
  });
}

describe("a refresh that fails after the page loaded", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path) => (path === "/api/games" ? [tibia] : []));
  });

  it.each([
    ["Inventory", InventoryPage, "No stock yet"],
    ["Customers", CustomersPage, "No customers yet"],
    ["Communities", CommunitiesPage, "No communities yet"],
    ["Games", GamesPage, "Tibia"],
  ])("keeps what %s was showing", async (_name, Page, content) => {
    const queryClient = renderPage(Page);

    expect(await screen.findByText(content)).toBeInTheDocument();

    await failRefresh(queryClient);

    expect(screen.getByText(content)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it.each([
    ["transaction", InventoryPage, "New transaction", "Create your first game"],
    ["customer", CustomersPage, "New customer", "Add one"],
    ["community", CommunitiesPage, "New community", "Add one"],
  ])("keeps the way out of an empty catalog in the %s form", async (_name, Page, open, link) => {
    fetcher.mockResolvedValue([]);
    const queryClient = renderPage(Page);

    await userEvent.click((await screen.findAllByRole("button", { name: open }))[0] as HTMLElement);
    expect(await screen.findByRole("link", { name: link })).toBeInTheDocument();

    await failRefresh(queryClient);

    expect(screen.getByRole("link", { name: link })).toBeInTheDocument();
  });

  it("keeps the game in the selector", async () => {
    const queryClient = renderPage(InventoryPage);
    const game = await screen.findByRole("combobox", { name: "Game" });

    await vi.waitFor(() => expect(game).toHaveTextContent("Tibia"));
    await failRefresh(queryClient);

    expect(game).toHaveTextContent("Tibia");
  });
});
