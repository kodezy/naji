import type { Game, InventoryAsset } from "@naji/schemas";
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
import { InventoryPage } from "@/features/inventory/page";
import { apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const RUNESCAPE = { id: "g1", name: "RuneScape", referenceId: null };
const RAGNAROK = { id: "g2", name: "Ragnarok", referenceId: null };

const SWORD: InventoryAsset = {
  assetId: "x1",
  name: "Sword",
  category: "Item",
  categoryIcon: "sword",
  gameId: RUNESCAPE.id,
  game: RUNESCAPE.name,
  quantity: 3,
  cost: "360.10",
  averageCost: "120.03",
  idleDays: 41,
  stocks: [
    {
      accountId: "a2",
      account: "Alt",
      serverId: "w1",
      server: "World 301",
      quantity: 1,
      cost: "160.00",
      averageCost: "160.00",
    },
    {
      accountId: "a1",
      account: "Main",
      serverId: "w1",
      server: "World 301",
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
  gameId: RUNESCAPE.id,
  game: RUNESCAPE.name,
  quantity: 500,
  cost: "50.20",
  averageCost: "0.10",
  idleDays: 1,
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
  averageCost: "0.90",
  stocks: GOLD.stocks.map((stock) => ({ ...stock, quantity: 10, cost: "9.00", averageCost: "0.90" })),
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

async function cardText(label: string) {
  const card = (await screen.findByText(label, { selector: "p" })).closest("[data-slot=card]") as HTMLElement;

  return card.textContent?.replaceAll("\u00a0", " ");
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

function respondWith(assets: InventoryAsset[] | Error, games: Game[] = [RUNESCAPE]) {
  fetcher.mockImplementation(async (path) => {
    if (path === "/api/games") {
      return games;
    }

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

  it("sums the stock cost and averages the idle days, and shows each asset's days without a sale", async () => {
    renderInventory();

    await waitFor(async () => expect(await cardText("Total cost")).toContain("$410.30"));

    expect(await cardText("Hold time")).toContain("21 days");

    const sword = screen.getByRole("row", { name: /Sword/ });
    const gold = screen.getByRole("row", { name: /Gold/ });

    expect(within(sword).getByText("41 days")).toHaveClass("text-loss");
    expect(within(gold).getByText("1 day")).not.toHaveClass("text-loss");
  });

  it("follows the asset search in the summary", async () => {
    renderInventory("/inventory?q=gold");

    await waitFor(async () => expect(await cardText("Total cost")).toContain("$50.20"));

    expect(await cardText("Hold time")).toContain("1 day");
  });

  it("hides the summary when there is no stock", async () => {
    respondWith([]);
    renderInventory();

    expect(await screen.findByText("No stock yet")).toBeInTheDocument();
    expect(screen.queryByText("Total cost", { selector: "p" })).not.toBeInTheDocument();
  });

  it("expands an asset into its stock per account and server", async () => {
    renderInventory();

    const toggle = await screen.findByRole("button", { name: "Show stock of Sword" });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Alt · World 301")).not.toBeInTheDocument();

    await userEvent.click(toggle);

    const opened = screen.getByRole("button", { name: "Hide stock of Sword" });
    const controlled = (opened.getAttribute("aria-controls") ?? "").split(" ");

    expect(opened).toHaveAttribute("aria-expanded", "true");
    expect(controlled).toHaveLength(2);
    expect(document.getElementById(controlled[0] ?? "")).toHaveTextContent("Alt · World 301");
    expect(document.getElementById(controlled[1] ?? "")).toHaveTextContent("Main · World 301");
  });

  it("expands an asset from anywhere on its row", async () => {
    renderInventory();

    await userEvent.click(await screen.findByText("Sword"));

    expect(screen.getByRole("button", { name: "Hide stock of Sword" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Alt · World 301")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Sword"));

    expect(screen.queryByText("Alt · World 301")).not.toBeInTheDocument();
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

  it("clears search before offering to clear the remaining game scope", async () => {
    respondWith([]);
    const router = renderInventory("/inventory?gameId=g1&q=missing");

    expect(await screen.findByText("No stock matches these filters")).toBeInTheDocument();

    await userEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Clear filters" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
    await userEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Clear game" }));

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

  it("groups same-named assets in game order and preserves the expanded position during sorting", async () => {
    const otherSword: InventoryAsset = {
      ...SWORD,
      assetId: "another-sword",
      gameId: RAGNAROK.id,
      game: RAGNAROK.name,
      quantity: 7,
      cost: "0.0000000000",
      averageCost: "0.00",
      stocks: [
        {
          accountId: "ra1",
          account: "Alt",
          serverId: "rs1",
          server: "Chaos",
          quantity: 7,
          cost: "0.00",
          averageCost: "0.00",
        },
      ],
    };
    respondWith([SWORD, GOLD, otherSword], [RUNESCAPE, RAGNAROK]);
    renderInventory();

    const ragnarok = await screen.findByRole("rowgroup", { name: RAGNAROK.name });
    const runescape = screen.getByRole("rowgroup", { name: RUNESCAPE.name });
    const groups = screen.getAllByRole("rowgroup").slice(1);

    expect(groups).toEqual([ragnarok, runescape]);
    expect(within(ragnarok).getByText("Sword")).toBeInTheDocument();
    expect(within(runescape).getByText("Sword")).toBeInTheDocument();

    const expand = within(ragnarok).getByRole("button", { name: "Show stock of Sword" });
    expand.focus();
    await userEvent.keyboard("{Enter}");
    expect(expand).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(within(ragnarok).getByText(RAGNAROK.name));

    const showGame = within(ragnarok).getByRole("button", { name: `Show ${RAGNAROK.name}` });
    expect(showGame).toHaveAttribute("aria-expanded", "false");
    expect(within(ragnarok).getByRole("cell", { name: "Game subtotal $0.00" })).toBeInTheDocument();
    expect(within(ragnarok).queryByText("Sword")).not.toBeInTheDocument();
    expect(within(runescape).getByText("Sword")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Total cost" }));
    expect(showGame).toHaveAttribute("aria-expanded", "false");

    showGame.focus();
    await userEvent.keyboard("{Enter}");
    expect(showGame).toHaveAttribute("aria-expanded", "true");

    const position = within(ragnarok).getByRole("row", { name: /Alt · Chaos/ });
    expect(within(position).getByRole("cell", { name: "7" })).toBeInTheDocument();
    expect(within(runescape).getAllByRole("row")[1]).toHaveTextContent("Sword");
    expect(within(runescape).queryByText("Alt · World 301")).not.toBeInTheDocument();
  });

  it("rounds the game subtotal after summing only the visible asset costs", async () => {
    respondWith(
      [
        { ...SWORD, cost: "0.0049999999" },
        { ...GOLD, cost: "0.0000000002" },
      ],
      [RUNESCAPE, RAGNAROK],
    );
    renderInventory();

    const group = await screen.findByRole("rowgroup", { name: RUNESCAPE.name });
    expect(within(group).getByRole("cell", { name: "Game subtotal $0.01" })).toBeInTheDocument();
    expect(within(group).getAllByRole("cell", { name: "$0.00" })).toHaveLength(2);

    await userEvent.type(screen.getByRole("searchbox", { name: "Search inventory" }), "Sword");

    expect(await within(group).findByRole("cell", { name: "Game subtotal $0.00" })).toBeInTheDocument();
    expect(within(group).queryByText("Gold")).not.toBeInTheDocument();
  });

  it("sorts by cost even when two exact amounts round to the same number", async () => {
    respondWith([
      { ...GOLD, cost: "10000000000000000.0000000001" },
      { ...SWORD, cost: "10000000000000000.0000000002" },
    ]);
    renderInventory("/inventory?sort=cost&order=desc");

    await screen.findByText("Gold");

    expect(assetNames()).toEqual(["Sword", "Gold"]);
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

    it("sorts average cost numerically in both directions", async () => {
      renderInventory("/inventory?sort=averageCost&order=desc");
      await screen.findByText("Silver");

      expect(assetNames().map((name) => name.slice(0, 5))).toEqual(["Sword", "Silve", "Bronz"]);

      await userEvent.click(within(screen.getByRole("columnheader", { name: "Average cost" })).getByRole("button"));

      expect(screen.getByRole("columnheader", { name: "Average cost" })).toHaveAttribute("aria-sort", "ascending");
      expect(assetNames().map((name) => name.slice(0, 5))).toEqual(["Bronz", "Silve", "Sword"]);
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
