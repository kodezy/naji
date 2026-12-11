import type { InventoryAsset } from "@naji/schemas";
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
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { InventoryPage } from "@/pages/inventory";
import { apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const SWORD: InventoryAsset = {
  assetId: "x1",
  name: "Sword",
  category: "Item",
  categoryIcon: "sword",
  game: "Tibia",
  quantity: 3,
  cost: "360.10",
  averageCost: "120.03",
  stocks: [
    {
      accountId: "a2",
      account: "Alt",
      serverId: "w1",
      server: "Antica",
      quantity: 1,
      cost: "160.00",
      averageCost: "160.00",
    },
    {
      accountId: "a1",
      account: "Main",
      serverId: "w1",
      server: "Antica",
      quantity: 2,
      cost: "200.10",
      averageCost: "100.05",
    },
  ],
};

const GOLD: InventoryAsset = {
  assetId: "x2",
  name: "Gold",
  category: "Currency",
  categoryIcon: "coins",
  game: "Tibia",
  quantity: 500,
  cost: "50.20",
  averageCost: "0.10",
  stocks: [
    {
      accountId: "a1",
      account: "Main",
      serverId: null,
      server: null,
      quantity: 500,
      cost: "50.20",
      averageCost: "0.10",
    },
  ],
};

const SILVER: InventoryAsset = {
  ...GOLD,
  assetId: "x3",
  name: "Silver",
  quantity: 10,
  cost: "9.00",
  averageCost: null,
  stocks: [],
};

const BRONZE: InventoryAsset = {
  ...GOLD,
  assetId: "x4",
  name: "Bronze",
  quantity: 20,
  cost: "10.00",
  averageCost: "0.50",
};

function assetNames() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[1]?.textContent ?? "");
}

function renderInventory(url = "/inventory") {
  const root = createRootRoute();
  const inventory = createRoute({
    getParentRoute: () => root,
    path: "/inventory",
    validateSearch: filterSearchSchema,
    component: () => (
      <SidebarProvider>
        <TooltipProvider>
          <InventoryPage />
        </TooltipProvider>
      </SidebarProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([inventory]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
}

function inventoryCalls(): URLSearchParams[] {
  return fetcher.mock.calls
    .filter(([path]) => path.startsWith("/api/inventory?"))
    .map(([path]) => new URLSearchParams(path.split("?")[1]));
}

function respondWith(assets: InventoryAsset[] | Error) {
  fetcher.mockImplementation(async (path) => {
    if (!path.startsWith("/api/inventory?")) {
      return [];
    }

    if (assets instanceof Error) {
      throw assets;
    }

    return assets;
  });
}

describe("InventoryPage", () => {
  beforeEach(() => {
    fetcher.mockReset();
    respondWith([GOLD, SWORD]);
  });

  it("expands an asset into its stock per account and server", async () => {
    renderInventory();

    const toggle = await screen.findByRole("button", { name: "Show stock of Sword" });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Alt · Antica")).not.toBeInTheDocument();

    await userEvent.click(toggle);

    const opened = screen.getByRole("button", { name: "Hide stock of Sword" });
    const controlled = (opened.getAttribute("aria-controls") ?? "").split(" ");

    expect(opened).toHaveAttribute("aria-expanded", "true");
    expect(controlled).toHaveLength(2);
    expect(document.getElementById(controlled[0] ?? "")).toHaveTextContent("Alt · Antica");
    expect(document.getElementById(controlled[1] ?? "")).toHaveTextContent("Main · Antica");
  });

  it("expands an asset from anywhere on its row", async () => {
    renderInventory();

    await userEvent.click(await screen.findByText("Sword"));

    expect(screen.getByRole("button", { name: "Hide stock of Sword" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Alt · Antica")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Sword"));

    expect(screen.queryByText("Alt · Antica")).not.toBeInTheDocument();
  });

  it("labels a pile with no account", async () => {
    respondWith([
      {
        ...SWORD,
        quantity: 4,
        cost: "400.00",
        averageCost: "100.00",
        stocks: [
          {
            accountId: null,
            account: null,
            serverId: null,
            server: null,
            quantity: 4,
            cost: "400.00",
            averageCost: "100.00",
          },
        ],
      },
    ]);
    renderInventory();

    await userEvent.click(await screen.findByRole("button", { name: "Show stock of Sword" }));

    expect(screen.getByText("No account")).toBeInTheDocument();
  });

  it("shows a currency stock by account only", async () => {
    renderInventory();

    await userEvent.click(await screen.findByRole("button", { name: "Show stock of Gold" }));

    expect(screen.getByText("Main")).toBeInTheDocument();
    expect(screen.queryByText(/Main ·/)).not.toBeInTheDocument();
  });

  it("sends the URL filters but never a period or customer", async () => {
    renderInventory("/inventory?gameId=g1&from=2026-11-01&to=2026-11-30&customerId=cu1");

    await waitFor(() => expect(inventoryCalls()).toHaveLength(1));

    expect(Object.fromEntries(inventoryCalls()[0] ?? [])).toEqual({ gameId: "g1" });
  });

  it("searches by asset name on the page", async () => {
    renderInventory("/inventory?q=swo");

    expect(await screen.findByText("Sword")).toBeInTheDocument();
    expect(screen.queryByText("Gold")).not.toBeInTheDocument();
    expect(screen.queryByText(/total cost/)).not.toBeInTheDocument();
  });

  it("invites a first purchase when there is no stock", async () => {
    respondWith([]);
    renderInventory();

    expect(await screen.findByText("No stock yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New transaction" })).toHaveLength(2);
  });

  it("offers to clear filters when nothing matches", async () => {
    respondWith([]);
    renderInventory("/inventory?gameId=g1");

    expect(await screen.findByText("No stock matches these filters")).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: "Clear filters" }).at(-1) as HTMLElement);

    await waitFor(() => expect(inventoryCalls().at(-1)?.has("gameId")).toBe(false));
  });

  it("offers a retry when the inventory fails to load", async () => {
    respondWith(new Error("offline"));
    renderInventory();

    expect(await screen.findByText("Could not load the inventory")).toBeInTheDocument();

    respondWith([SWORD]);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Sword")).toBeInTheDocument();
  });

  describe("sorting", () => {
    beforeEach(() => {
      respondWith([SILVER, BRONZE, SWORD]);
    });

    it("keeps the API order until a column is chosen", async () => {
      renderInventory();
      await screen.findByText("Silver");

      expect(assetNames().map((name) => name.slice(0, 5))).toEqual(["Silve", "Bronz", "Sword"]);
      expect(screen.getByRole("columnheader", { name: "Asset" })).toHaveAttribute("aria-sort", "none");
    });

    it("sorts money as numbers and cycles natural, reversed, default", async () => {
      const router = renderInventory();
      const header = await screen.findByRole("columnheader", { name: "Total cost" });

      await userEvent.click(within(header).getByRole("button"));

      await waitFor(() => expect(router.state.location.search).toMatchObject({ sort: "cost", order: "desc" }));
      expect(screen.getByRole("columnheader", { name: "Total cost" })).toHaveAttribute("aria-sort", "descending");
      expect(assetNames()[0]).toContain("Sword");
      expect(assetNames()[1]).toContain("Bronze");
      expect(assetNames()[2]).toContain("Silver");

      await userEvent.click(within(screen.getByRole("columnheader", { name: "Total cost" })).getByRole("button"));

      await waitFor(() => expect(router.state.location.search).toMatchObject({ sort: "cost", order: "asc" }));
      expect(assetNames()[0]).toContain("Silver");

      await userEvent.click(within(screen.getByRole("columnheader", { name: "Total cost" })).getByRole("button"));

      await waitFor(() => expect(router.state.location.search).not.toHaveProperty("sort"));
      expect(screen.getByRole("columnheader", { name: "Total cost" })).toHaveAttribute("aria-sort", "none");
      expect(assetNames()[0]).toContain("Silver");
    });

    it("puts a missing average cost last in both directions", async () => {
      renderInventory("/inventory?sort=averageCost&order=desc");
      await screen.findByText("Silver");

      expect(assetNames().at(-1)).toContain("Silver");

      await userEvent.click(within(screen.getByRole("columnheader", { name: "Average cost" })).getByRole("button"));

      expect(screen.getByRole("columnheader", { name: "Average cost" })).toHaveAttribute("aria-sort", "ascending");
      expect(assetNames().at(-1)).toContain("Silver");
    });

    it("restores an A to Z sort from the URL", async () => {
      renderInventory("/inventory?sort=asset");
      await screen.findByText("Silver");

      expect(screen.getByRole("columnheader", { name: "Asset" })).toHaveAttribute("aria-sort", "ascending");
      expect(assetNames().map((name) => name.slice(0, 5))).toEqual(["Bronz", "Silve", "Sword"]);
    });

    it("does not send the sort to the API", async () => {
      renderInventory("/inventory?sort=cost&order=asc");
      await screen.findByText("Silver");

      expect(inventoryCalls()[0]?.has("sort")).toBe(false);
    });
  });

  it("switches the inventory copy when Brasil is chosen", async () => {
    renderInventory();

    await screen.findByRole("columnheader", { name: "Asset" });

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("columnheader", { name: "Ativo" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Buscar por ativo")).toBeInTheDocument();
  });
});
