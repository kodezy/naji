import type { AssetTransactionDto } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransactionForm } from "@/components/transactions/transaction-form";
import { apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

const fetcher = vi.mocked(apiFetch);
const onDone = vi.fn();

const WEAPON = { id: "rc1", name: "Item", icon: "package" };
const HUNT = { id: "rc2", name: "Hunt", icon: "swords" };
const ITEMS_PATH = "/api/reference/games/r1/items?q=";

const item = (id: string, name: string, namePt: string | null = null) => ({
  id,
  names: { "en-US": name, "pt-BR": namePt },
  category: WEAPON,
});

const REFERENCE_ITEMS = [
  item("i1", "Magic Sword"),
  item("i2", "Magic Longsword"),
  item("i3", "Fire Axe", "Machado de Fogo"),
];

const catalog: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "Tibia", referenceId: "r1" },
    { id: "g2", name: "Private server", referenceId: null },
  ],
  "/api/servers": [{ id: "w1", gameId: "g1", name: "Antica", referenceId: "s1" }],
  "/api/categories": [
    { id: "c1", gameId: "g1", name: "Gear", icon: "package", referenceId: "rc1" },
    { id: "c2", gameId: "g1", name: "Rare", icon: "gem", referenceId: null },
  ],
  "/api/assets": [
    { id: "x1", gameId: "g1", categoryId: "c1", name: "Magic Wand", referenceId: null },
    { id: "x2", gameId: "g1", categoryId: "c1", name: "Gold", referenceId: null },
    { id: "x3", gameId: "g2", categoryId: "c9", name: "Magic Coin", referenceId: null },
  ],
  "/api/services": [{ id: "sv1", gameId: "g1", serviceTypeId: "t1", name: "Quest", referenceId: null }],
  "/api/service-types": [{ id: "t1", gameId: "g1", name: "Quest", icon: "scroll-text", referenceId: null }],
  "/api/reference/games/r1/servers": [
    { id: "s1", name: "Antica" },
    { id: "s2", name: "Secura" },
  ],
  "/api/reference/games/r1/services": [
    { id: "rs1", names: { "en-US": "Bestiary", "pt-BR": "Bestiário" }, category: HUNT },
  ],
};

const SAVED: AssetTransactionDto = {
  id: "t1",
  recordKind: "ASSET",
  type: "BUY",
  gameId: "g1",
  accountId: null,
  assetId: "x9",
  serverId: "w9",
  customerId: null,
  quantity: 1,
  total: "100.00",
  unitPrice: "100.00",
  occurredOn: "2026-12-04T00:00",
  description: null,
  costOfSale: null,
  profit: null,
  createdAt: "2026-12-04T10:00:00.000Z",
  asset: { id: "x9", name: "Magic Sword" },
  account: null,
  server: { id: "w9", name: "Secura" },
  customer: null,
  media: [],
};

type Handler = (path: string, init?: RequestInit) => unknown;

function respond(override: Handler = () => undefined) {
  fetcher.mockImplementation(async (path, init) => {
    const answer = await override(path, init);

    if (answer !== undefined) {
      return answer;
    }

    if (path.startsWith(ITEMS_PATH)) {
      const word = new URLSearchParams(path.split("?")[1]).get("q")?.toLowerCase().split(" ")[0] ?? "";

      return REFERENCE_ITEMS.filter(({ names }) => Object.values(names).some((n) => n?.toLowerCase().includes(word)));
    }

    return catalog[path] ?? [];
  });
}

function renderForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TransactionForm mode="create" initialGameId="g1" onDirtyChange={vi.fn()} onDone={onDone} {...props} />
    </QueryClientProvider>,
  );
}

async function openForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  renderForm(props);
  await waitFor(() => expect(screen.getByRole("combobox", { name: /Game|Jogo/ })).toHaveTextContent(/Tibia|Private/));
}

async function search(field: string, text: string) {
  await userEvent.click(screen.getByRole("combobox", { name: field }));
  await userEvent.type(screen.getByPlaceholderText(/^(Search|Buscar) /), text);
}

async function pick(field: string, text: string, option: string) {
  await search(field, text);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

function optionNames() {
  return screen.getAllByRole("option").map((option) => option.textContent);
}

async function save(amount = "Total") {
  await userEvent.type(screen.getByLabelText(amount), "10000");
  await userEvent.click(screen.getByRole("button", { name: /Create transaction|Criar transação/ }));
  await waitFor(() => expect(sent()).toBeDefined());
}

function sent() {
  const post = fetcher.mock.calls.find(([path, init]) => path === "/api/transactions" && init?.method === "POST");

  return post && JSON.parse(String(post[1]?.body));
}

function itemSearches() {
  return fetcher.mock.calls.flatMap(([path]) => (path.startsWith(ITEMS_PATH) ? [path.slice(ITEMS_PATH.length)] : []));
}

describe("TransactionForm in a linked game", () => {
  beforeEach(() => {
    fetcher.mockReset();
    onDone.mockReset();
    respond();
  });

  it("shows own assets before typing and one ranked list after", async () => {
    await openForm();
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));

    expect(optionNames()).toEqual(["Gold", "Magic Wand"]);

    await userEvent.type(screen.getByPlaceholderText("Search asset"), "magic");
    await screen.findByRole("option", { name: "Magic Sword" });

    expect(optionNames()).toEqual(["Magic Wand", "Magic Longsword", "Magic Sword", "Create 'magic'"]);
    expect(await screen.findByText("3 results")).toHaveClass("sr-only");
  });

  it("searches from two characters and once typing stops", async () => {
    await openForm();
    await search("Asset", "m");
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));

    expect(itemSearches()).toEqual([]);

    await userEvent.type(screen.getByPlaceholderText("Search asset"), "agic");
    await screen.findByRole("option", { name: "Magic Sword" });

    expect(itemSearches()).toEqual(["magic"]);
  });

  it("creates the asset from the chosen item, under the linked category", async () => {
    await openForm();
    await pick("Asset", "magic", "Magic Sword");

    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent(/^Magic Sword$/);
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Gear");

    await save();

    expect(sent().newAsset).toEqual({ referenceId: "i1", locale: "en-US" });
    expect(sent()).not.toHaveProperty("assetId");
  });

  it("sends the category only when the person changes it", async () => {
    await openForm();
    await pick("Asset", "magic", "Magic Sword");
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Rare" }));
    await save();

    expect(sent().newAsset).toEqual({ referenceId: "i1", locale: "en-US", categoryId: "c2" });
  });

  it("shows the item's own category when the game does not have it", async () => {
    respond((path) => (path === "/api/categories" ? [] : undefined));
    await openForm();
    await pick("Asset", "magic", "Magic Sword");

    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Item");

    await save();

    expect(sent().newAsset).toEqual({ referenceId: "i1", locale: "en-US" });
  });

  it("offers no Create for the exact name of a suggestion", async () => {
    await openForm();
    await search("Asset", "MAGIC SWORD");
    await screen.findByRole("option", { name: "Magic Sword" });

    expect(screen.queryByRole("option", { name: /^Create/ })).not.toBeInTheDocument();
  });

  it("keeps the name and language of the choice after the interface language changes", async () => {
    await openForm();
    await pick("Asset", "fire", "Fire Axe");
    act(() => setLocale("pt-BR"));

    expect(screen.getByRole("combobox", { name: "Ativo" })).toHaveTextContent(/^Fire Axe$/);

    await save();

    expect(sent().newAsset).toEqual({ referenceId: "i3", locale: "en-US" });
  });

  it("goes back to a typed asset or an own one after choosing a suggestion", async () => {
    await openForm();
    await pick("Asset", "magic", "Magic Sword");
    await pick("Asset", "Rope", "Create 'Rope'");

    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("New: Rope");
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Choose a category");

    await pick("Asset", "magic", "Magic Wand");
    await save();

    expect(sent().assetId).toBe("x1");
    expect(sent()).not.toHaveProperty("newAsset");
  });

  it("moves the highlight from Create to the first result, but never from an own asset", async () => {
    await openForm();
    await search("Asset", "sword");
    await screen.findByRole("option", { name: "Magic Sword" });

    await waitFor(() =>
      expect(screen.getByRole("option", { name: "Magic Sword" })).toHaveAttribute("aria-selected", "true"),
    );

    await userEvent.clear(screen.getByPlaceholderText("Search asset"));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "wand");

    expect(screen.getByRole("option", { name: "Magic Wand" })).toHaveAttribute("aria-selected", "true");
  });

  it("keeps an own asset highlighted when a better match arrives above it", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    respond(async (path) => {
      if (path.startsWith(ITEMS_PATH)) {
        await held;

        return [item("i9", "Wand")];
      }
    });
    await openForm();
    await search("Asset", "wand");

    expect(screen.getByRole("option", { name: "Magic Wand" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "Create 'wand'" })).toBeInTheDocument();

    await waitFor(() => expect(itemSearches()).toEqual(["wand"]));
    release();
    await screen.findByRole("option", { name: "Wand" });

    expect(optionNames()).toEqual(["Wand", "Magic Wand"]);
    expect(screen.getByRole("option", { name: "Magic Wand" })).toHaveAttribute("aria-selected", "true");
  });

  it("keeps own assets and Create when the search fails", async () => {
    respond((path) => {
      if (path.startsWith(ITEMS_PATH)) {
        throw new Error("offline");
      }
    });
    await openForm();
    await search("Asset", "magic");

    expect(await screen.findByText("Suggestions unavailable")).toBeInTheDocument();
    expect(optionNames()).toEqual(["Magic Wand", "Create 'magic'"]);
  });

  it("shows stock only for assets that have it", async () => {
    respond((path) =>
      path === "/api/inventory?gameId=g1"
        ? [
            {
              assetId: "x1",
              name: "Magic Wand",
              category: "Gear",
              categoryIcon: "package",
              gameId: "g1",
              game: "Tibia",
              quantity: 7,
              cost: "7.00",
              averageCost: "1.00",
              idleDays: 0,
              stocks: [],
            },
          ]
        : undefined,
    );
    await openForm();
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));

    await waitFor(() => expect(optionNames()).toEqual(["Gold", "Magic Wand7"]));
  });

  it("offers known servers before typing and creates the chosen one", async () => {
    await openForm();
    await pick("Asset", "gold", "Gold");
    await userEvent.click(screen.getByRole("combobox", { name: "Server" }));
    await screen.findByRole("option", { name: "Secura" });

    expect(optionNames()).toEqual(["No server", "Antica", "Secura"]);

    await userEvent.type(screen.getByPlaceholderText("Search server"), "Nowhere");

    expect(screen.queryByRole("option")).not.toBeInTheDocument();

    await userEvent.clear(screen.getByPlaceholderText("Search server"));
    await userEvent.click(await screen.findByRole("option", { name: "Secura" }));

    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("Secura");

    await save();

    expect(sent().newServer).toEqual({ referenceId: "s2", locale: "en-US" });
    expect(sent()).not.toHaveProperty("serverId");
  });

  it("sells to a new server from zero and still lists the stock without a server", async () => {
    const cost = { cost: "5.00", averageCost: "1.00" };
    const stock = { accountId: null, account: null, serverId: null, server: null, quantity: 5, ...cost };

    respond((path) =>
      path.startsWith("/api/inventory/balance")
        ? { quantity: 5, quantityAtDate: 5, stocks: [stock], ...cost }
        : undefined,
    );
    await openForm();
    await userEvent.click(screen.getByRole("radio", { name: "Sell" }));
    await pick("Asset", "gold", "Gold");

    expect(await screen.findByText("5 available")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Server" }));
    await userEvent.click(await screen.findByRole("option", { name: "Secura" }));

    expect(await screen.findByText(/1 .*zero cost/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /stock/i }));
    await userEvent.click(await screen.findByRole("button", { name: /No server/ }));

    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("No server");
    expect(await screen.findByText("5 available")).toBeInTheDocument();
  });

  it("forgets the chosen server when the kind of record changes", async () => {
    await openForm();
    await userEvent.click(screen.getByRole("combobox", { name: "Server" }));
    await userEvent.click(await screen.findByRole("option", { name: "Secura" }));
    await userEvent.click(screen.getByRole("radio", { name: "Service" }));

    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("No server");
  });

  it("creates a service from a suggestion with the category it lacks", async () => {
    await openForm({ initialKind: "SERVICE" });
    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
    await userEvent.click(await screen.findByRole("option", { name: "Bestiary" }));

    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Hunt");

    await save("Price");

    expect(sent().newService).toEqual({ referenceId: "rs1", locale: "en-US" });
  });

  it("keeps what the save created when an upload has to be retried", async () => {
    respond((path, init) => {
      if (path === "/api/transactions" && init?.method === "POST") {
        return SAVED;
      }

      if (path === "/api/transactions/t1" && init?.method === "PATCH") {
        return SAVED;
      }

      if (path === "/api/transactions/t1/media") {
        throw new Error("storage unavailable");
      }
    });
    await openForm();
    await userEvent.upload(screen.getByLabelText("Choose files"), new File(["note"], "a.txt", { type: "text/plain" }));
    await pick("Asset", "magic", "Magic Sword");
    await userEvent.click(screen.getByRole("combobox", { name: "Server" }));
    await userEvent.click(await screen.findByRole("option", { name: "Secura" }));
    await save();
    await screen.findByText("Upload failed. It will retry on save.");

    await userEvent.type(screen.getByLabelText("Note"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    await waitFor(() => expect(fetcher.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(true));

    const patch = fetcher.mock.calls.find(([, init]) => init?.method === "PATCH");

    expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ assetId: "x9", serverId: "w9", description: "x" });
  });

  it("offers only own records while editing", async () => {
    renderForm({ mode: "edit", transaction: { ...SAVED, assetId: "x1", serverId: "w1" } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Magic Wand"));
    await search("Asset", "magic");

    expect(optionNames()).toEqual(["Magic Wand"]);
    expect(fetcher.mock.calls.some(([path]) => path.startsWith("/api/reference"))).toBe(false);
  });

  it("searches nothing in a game that is not linked", async () => {
    await openForm({ initialGameId: "g2" });
    await search("Asset", "magic");

    expect(screen.getByRole("option", { name: "Magic Coin" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(fetcher.mock.calls.some(([path]) => path.startsWith("/api/reference"))).toBe(false);
  });
});
