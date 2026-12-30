import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GamePage } from "@/features/catalog/games/pages/details";
import { GamesPage } from "@/features/catalog/games/pages/list";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({
    to,
    params,
    search,
    children,
  }: {
    to: string;
    params?: Record<string, string>;
    search?: Record<string, string>;
    children: React.ReactNode;
  }) => {
    const path = Object.entries(params ?? {}).reduce((acc, [key, value]) => acc.replace(`$${key}`, value), to);
    const query = search ? `?${new URLSearchParams(search)}` : "";

    return <a href={`${path}${query}`}>{children}</a>;
  },
}));

vi.mock("@/components/layout/page-header", () => ({
  PageHeader: ({ title, action }: { title: React.ReactNode; action?: React.ReactNode }) => (
    <header>
      {title}
      {action}
    </header>
  ),
}));

const fetcher = vi.mocked(apiFetch);

const data: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "RuneScape", referenceId: null },
    { id: "g2", name: "Ragnarok", referenceId: null },
    { id: "g4", name: "MapleStory", referenceId: null },
  ],
  "/api/accounts": [
    { id: "a1", gameId: "g1", name: "Main" },
    { id: "a2", gameId: "g1", name: "Alt" },
  ],
  "/api/servers": [{ id: "w1", gameId: "g1", name: "World 301", referenceId: null }],
  "/api/categories": [
    { id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null },
    { id: "c2", gameId: "g1", name: "Character", icon: "user-round", referenceId: null },
    { id: "c3", gameId: "g1", name: "Currency", icon: "coins", referenceId: null },
  ],
  "/api/service-categories": [
    { id: "s1", gameId: "g1", name: "Minigame", icon: "tag", referenceId: null },
    { id: "s2", gameId: "g1", name: "Quest", icon: "tag", referenceId: null },
    { id: "s3", gameId: "g2", name: "Escort", icon: "tag", referenceId: null },
  ],
  "/api/services": [
    { id: "sv1", gameId: "g1", serviceCategoryId: "s1", name: "Barrows chests", referenceId: null },
    { id: "sv2", gameId: "g1", serviceCategoryId: "s2", name: "Quest Cape", referenceId: null },
    { id: "sv3", gameId: "g2", serviceCategoryId: "s3", name: "Escort run", referenceId: null },
  ],
  "/api/games/g1/deletion-impact": { accounts: 2, servers: 1, assets: 2, services: 2, transactions: 14 },
  "/api/games/g2/deletion-impact": { accounts: 0, servers: 0, assets: 1, services: 0, transactions: 0 },
  "/api/games/g4/deletion-impact": { accounts: 0, servers: 0, assets: 0, services: 0, transactions: 0 },
  "/api/assets": [
    { id: "gold", gameId: "g1", categoryId: "c3", name: "Gold", referenceId: null },
    { id: "x1", gameId: "g1", categoryId: "c1", name: "Mithril Sword", referenceId: null },
    { id: "zeny", gameId: "g2", categoryId: "c1", name: "Zeny", referenceId: null },
  ],
};

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function wrap(node: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>{node}</TooltipProvider>
      <Toaster />
    </QueryClientProvider>,
  );
}

function GameWithTabs() {
  const [tab, setTab] = useState<React.ComponentProps<typeof GamePage>["tab"]>("accounts");

  return <GamePage gameId="g1" tab={tab} onTabChange={setTab} />;
}

describe("Games", () => {
  beforeEach(() => {
    fetcher.mockReset();
    navigate.mockReset();
    fetcher.mockImplementation(async (path, init) => (init?.method ? {} : (data[path] ?? [])));
  });

  it("lists each game with its counts and links to it", async () => {
    wrap(<GamesPage />);

    const runescape = await screen.findByRole("link", { name: /RuneScape/ });

    expect(runescape).toHaveTextContent("2 accounts · 1 server · 2 assets");
    expect(runescape).toHaveAttribute("href", "/games/g1");
    expect(screen.getByRole("link", { name: /Ragnarok/ })).toHaveTextContent("0 accounts · 0 servers · 1 asset");
    expect(screen.getByRole("link", { name: /MapleStory/ })).toHaveTextContent("0 accounts · 0 servers · 0 assets");
  });

  it("renames a game from its row without opening it", async () => {
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Edit RuneScape" }));
    await userEvent.clear(screen.getByLabelText("Game name"));
    await userEvent.type(screen.getByLabelText("Game name"), "RuneScape Classic{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/games/g1");
    expect(mutations()[0]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "RuneScape Classic" });
    expect(navigate).not.toHaveBeenCalled();
  });

  it("keeps the name when the rename is cancelled with Escape", async () => {
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Edit RuneScape" }));
    await userEvent.type(screen.getByLabelText("Game name"), " Classic{Escape}");

    expect(mutations()).toHaveLength(0);
    expect(await screen.findByRole("link", { name: /RuneScape/ })).toBeInTheDocument();
  });

  it("deletes a game from its row after confirming", async () => {
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete MapleStory" }));
    const dialog = await screen.findByRole("alertdialog");
    const confirm = within(dialog).getByRole("button", { name: "Delete" });

    await waitFor(() => expect(confirm).toBeEnabled());

    expect(within(dialog).queryByLabelText(/to confirm/)).not.toBeInTheDocument();
    expect(within(dialog).getByText("permanently").tagName).toBe("STRONG");

    await userEvent.click(confirm);
    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/games/g4/delete-with-records");
    expect(mutations()[0]?.[1]?.method).toBe("POST");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({
      accounts: 0,
      servers: 0,
      assets: 0,
      services: 0,
      transactions: 0,
      name: "MapleStory",
    });
    expect(await screen.findByText("Game deleted")).toBeInTheDocument();
  });

  it("requires a name before creating a game", async () => {
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "New game" }));

    expect(screen.getByRole("button", { name: "Create game" })).toBeDisabled();

    await userEvent.type(screen.getByLabelText("Name"), "Lineage");

    expect(screen.getByRole("button", { name: "Create game" })).toBeEnabled();
  });

  it("creates a game and opens it", async () => {
    fetcher.mockImplementation(async (path, init) =>
      init?.method ? { id: "g3", name: "Ragnarok", referenceId: null } : (data[path] ?? []),
    );
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "New game" }));
    await userEvent.type(screen.getByLabelText("Name"), "  Ragnarok ");
    await userEvent.click(screen.getByRole("button", { name: "Create game" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));
    await waitFor(() => expect(navigate).toHaveBeenCalled());

    expect(mutations()[0]?.[0]).toBe("/api/games");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Ragnarok" });
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ to: "/games/$gameId", params: { gameId: "g3" } }));
  });

  it("opens the new game dialog when asked from the URL", async () => {
    wrap(<GamesPage createOpen />);

    expect(await screen.findByRole("dialog", { name: "New game" })).toBeInTheDocument();
  });

  it("shows the empty state with a way to create the first game", async () => {
    fetcher.mockImplementation(async () => []);
    wrap(<GamesPage />);

    expect(await screen.findByText("No games yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create your first game" })).toBeInTheDocument();
  });

  it("shows an error with a retry when the games fail to load", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/games") {
        throw new Error("offline");
      }

      return [];
    });
    wrap(<GamesPage />);

    expect(await screen.findByText("Could not load the games")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByText("No games yet")).not.toBeInTheDocument();
  });

  it("opens the tab from the URL", async () => {
    wrap(<GamePage gameId="g1" tab="servers" onTabChange={vi.fn()} />);

    expect(await screen.findByRole("tab", { name: "Servers" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("World 301")).toBeInTheDocument();
  });

  it("starts loading the other catalog tabs before they are selected", async () => {
    const servers = Promise.withResolvers<unknown>();

    fetcher.mockImplementation(async (path) => (path === "/api/servers" ? servers.promise : (data[path] ?? [])));

    wrap(<GameWithTabs />);

    const accounts = await screen.findByRole("tabpanel", { name: "Accounts" });
    expect(await within(accounts).findByText("Main")).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith("/api/servers");

    await userEvent.click(screen.getByRole("tab", { name: "Servers" }));

    const serversPanel = screen.getByRole("tabpanel", { name: "Servers" });
    expect(within(serversPanel).queryByText("Main")).not.toBeInTheDocument();

    servers.resolve(data["/api/servers"]);

    expect(await within(serversPanel).findByText("World 301")).toBeInTheDocument();
    expect(fetcher.mock.calls.filter(([path]) => path === "/api/servers")).toHaveLength(1);
  });

  it("shows each catalog tab with only its text label", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    for (const name of ["Accounts", "Servers", "Assets", "Services"]) {
      const tab = await screen.findByRole("tab", { name });

      expect(tab.querySelector("svg")).toBeNull();
    }

    expect(screen.queryByRole("tab", { name: "Categories" })).not.toBeInTheDocument();
  });

  it("reports the selected tab", async () => {
    const onTabChange = vi.fn();

    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={onTabChange} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Assets" }));

    expect(onTabChange).toHaveBeenCalledWith("assets");
  });

  it("adds an account with the game id", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await screen.findByText("Main");
    await userEvent.click(screen.getByRole("button", { name: "New account" }));
    const dialog = await screen.findByRole("dialog", { name: "New account" });

    await userEvent.type(within(dialog).getByLabelText("Name"), "Bank");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/accounts");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ gameId: "g1", name: "Bank" });
  });

  it("renames an account", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Edit Main" }));
    await userEvent.clear(screen.getByLabelText("Rename account"));
    await userEvent.type(screen.getByLabelText("Rename account"), "Primary{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/accounts/a1");
    expect(mutations()[0]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Primary" });
  });

  it("explains an in-use delete and keeps the row", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "DELETE") {
        throw new ApiRequestError(409, { code: "IN_USE", message: "In use" });
      }

      return data[path] ?? [];
    });

    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete Main" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText(/is in use by transactions/)).toBeInTheDocument();
    expect(screen.getByText("Main")).toBeInTheDocument();
  });

  it("creates an asset with a category", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "New asset" }));
    const dialog = await screen.findByRole("dialog", { name: "New asset" });

    await userEvent.type(within(dialog).getByLabelText("Name"), "Fire Axe");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create asset" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ gameId: "g1", name: "Fire Axe", categoryId: "c1" });
  });

  it("changes an asset's category", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Category for Mithril Sword" }));
    await userEvent.click(await screen.findByRole("radio", { name: "Character" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/assets/x1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ categoryId: "c2" });
  });

  it("shows a currency asset as its category", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    expect(await screen.findByText("Gold")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Category for Gold" })).toHaveTextContent("Currency");
  });

  it("renames the game from the page title", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Rename RuneScape" }));
    await userEvent.clear(screen.getByLabelText("Game name"));
    await userEvent.type(screen.getByLabelText("Game name"), "RuneScape Classic{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/games/g1");
    expect(mutations()[0]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "RuneScape Classic" });
  });

  it("lists the game's assets and asset categories, each in its own section", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    await screen.findByText("Mithril Sword");

    const assets = screen.getByRole("region", { name: "Assets" });
    const categories = screen.getByRole("region", { name: "Categories" });

    expect(within(assets).getByText("Mithril Sword")).toBeInTheDocument();
    expect(within(assets).queryByText("Zeny")).not.toBeInTheDocument();
    expect(within(categories).getByText("Item")).toBeInTheDocument();
    expect(within(categories).getByText("Character")).toBeInTheDocument();
    expect(within(categories).getByText("Currency")).toBeInTheDocument();
    expect(screen.queryByText("Minigame")).not.toBeInTheDocument();
  });

  it("opens the matching dialog from each asset section's New action", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    await screen.findByText("Mithril Sword");

    await userEvent.click(
      within(screen.getByRole("region", { name: "Categories" })).getByRole("button", { name: "New category" }),
    );
    expect(await screen.findByRole("dialog", { name: "New asset category" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(
      within(screen.getByRole("region", { name: "Assets" })).getByRole("button", { name: "New asset" }),
    );
    expect(await screen.findByRole("dialog", { name: "New asset" })).toBeInTheDocument();
  });

  it("lists the game's services with their categories and its service categories", async () => {
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await screen.findByText("Barrows chests");

    const services = screen.getByRole("region", { name: "Services" });
    const categories = screen.getByRole("region", { name: "Categories" });

    expect(within(services).getByText("Barrows chests")).toBeInTheDocument();
    expect(within(services).getByRole("button", { name: "Category for Barrows chests" })).toHaveTextContent("Minigame");
    expect(within(services).getByRole("button", { name: "Category for Quest Cape" })).toHaveTextContent("Quest");
    expect(within(services).queryByText("Escort run")).not.toBeInTheDocument();
    expect(within(categories).getByText("Minigame")).toBeInTheDocument();
    expect(within(categories).getByText("Quest")).toBeInTheDocument();
    expect(within(categories).queryByText("Escort")).not.toBeInTheDocument();
    expect(screen.queryByText("Mithril Sword")).not.toBeInTheDocument();
  });

  it("opens the matching dialog from each service section's New action", async () => {
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await screen.findByText("Barrows chests");

    await userEvent.click(
      within(screen.getByRole("region", { name: "Categories" })).getByRole("button", { name: "New category" }),
    );
    expect(await screen.findByRole("dialog", { name: "New service category" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(
      within(screen.getByRole("region", { name: "Services" })).getByRole("button", { name: "New service" }),
    );
    expect(await screen.findByRole("dialog", { name: "New service" })).toBeInTheDocument();
  });

  it("creates a service with a category", async () => {
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "New service" }));
    const dialog = await screen.findByRole("dialog", { name: "New service" });

    await userEvent.type(within(dialog).getByLabelText("Name"), "Night run");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create service" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/services");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({
      gameId: "g1",
      name: "Night run",
      serviceCategoryId: "s1",
    });
  });

  it("changes a service's category", async () => {
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Category for Barrows chests" }));
    await userEvent.click(await screen.findByRole("radio", { name: "Quest" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/services/sv1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ serviceCategoryId: "s2" });
  });

  it("suggests the registered service in place of a duplicate name", async () => {
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "New service" }));
    await userEvent.type(await screen.findByLabelText("Name"), "barrows CHESTS");

    expect(await screen.findByText("A service named Barrows chests already exists in this game.")).toBeInTheDocument();
  });

  it("creates and renames a service category in its own game", async () => {
    fetcher.mockImplementation(async (path, init) =>
      init?.method ? { id: "s9", gameId: "g1", name: "Saved", icon: "tag", referenceId: null } : (data[path] ?? []),
    );
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await screen.findByText("Barrows chests");
    await userEvent.click(
      within(screen.getByRole("region", { name: "Categories" })).getByRole("button", { name: "New category" }),
    );
    await userEvent.type(await screen.findByLabelText("Name"), "Dungeon");
    await userEvent.click(screen.getByRole("button", { name: "Create category" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));
    expect(mutations()[0]?.[0]).toBe("/api/service-categories");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ gameId: "g1", name: "Dungeon", icon: "tag" });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Edit Minigame" }));
    await userEvent.clear(screen.getByLabelText("Rename service category"));
    await userEvent.type(screen.getByLabelText("Rename service category"), "Raid{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(2));
    expect(mutations()[1]?.[0]).toBe("/api/service-categories/s1");
    expect(mutations()[1]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(mutations()[1]?.[1]?.body))).toEqual({ name: "Raid" });
  });

  it("changes a service category icon", async () => {
    fetcher.mockImplementation(async (path, init) =>
      init?.method
        ? { id: "s1", gameId: "g1", name: "Minigame", icon: "sword", referenceId: null }
        : (data[path] ?? []),
    );
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Icon for Minigame" }));
    await userEvent.click(screen.getByRole("button", { name: "Sword" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));
    expect(mutations()[0]?.[0]).toBe("/api/service-categories/s1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ icon: "sword" });
  });

  it("moves the services of a category in use to another category of the game", async () => {
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await screen.findByText("Barrows chests");
    await userEvent.click(screen.getByRole("button", { name: "Delete Minigame" }));

    expect(await screen.findByText("1 service uses this category. Move it to:")).toBeInTheDocument();

    screen.getByRole("combobox", { name: "Destination category" }).focus();
    await userEvent.keyboard("{Enter}");

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Quest"]);

    await userEvent.keyboard("{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Move and delete" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));
    expect(mutations()[0]?.[0]).toBe("/api/service-categories/s1?moveTo=s2");
    expect(mutations()[0]?.[1]?.method).toBe("DELETE");
  });

  it("refuses to delete a service that has transactions and says why", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "DELETE") {
        throw new ApiRequestError(409, { code: "IN_USE", message: "The service has transactions" });
      }

      return init?.method ? {} : (data[path] ?? []);
    });
    wrap(<GamePage gameId="g1" tab="services" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete Barrows chests" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));

    expect(await screen.findByText(/Service not deleted/)).toBeInTheDocument();
    expect(screen.getByText("Barrows chests")).toBeInTheDocument();
  });

  it("deletes a game with its records only after typing its name", async () => {
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete RuneScape" }));
    const dialog = await screen.findByRole("alertdialog");
    const confirm = within(dialog).getByRole("button", { name: "Delete" });
    const name = await within(dialog).findByLabelText("Type RuneScape to confirm");

    expect(dialog).toHaveTextContent(
      "This game and 2 accounts, 1 server, 2 assets, 2 services, and 14 transactions with their attachments will be permanently deleted.",
    );
    expect(within(dialog).getByText("permanently").tagName).toBe("STRONG");
    expect(confirm).toBeDisabled();

    await userEvent.type(name, "runescape");

    expect(confirm).toBeDisabled();

    await userEvent.clear(name);
    await userEvent.type(name, "RuneScape");
    await userEvent.click(confirm);
    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/games/g1/delete-with-records");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({
      accounts: 2,
      servers: 1,
      assets: 2,
      services: 2,
      transactions: 14,
      name: "RuneScape",
    });
    expect(await screen.findByText("Game and records deleted")).toBeInTheDocument();
  });

  it("closes and says nothing was deleted when the game's records changed", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        throw new ApiRequestError(409, { code: "CONFLICT", message: "The game records changed" });
      }

      return init?.method ? {} : (data[path] ?? []);
    });
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete RuneScape" }));
    const dialog = await screen.findByRole("alertdialog");

    await userEvent.type(await within(dialog).findByLabelText("Type RuneScape to confirm"), "RuneScape");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText(/Nothing was deleted. The game or its records changed/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /RuneScape/ })).toBeInTheDocument();
  });

  it("says when the game does not exist", async () => {
    wrap(<GamePage gameId="missing" tab="accounts" onTabChange={vi.fn()} />);

    expect(await screen.findByText(/Game not found/)).toBeInTheDocument();
  });

  it("switches the catalog copy when Brasil is chosen", async () => {
    wrap(<GamesPage />);

    await screen.findByRole("button", { name: "New game" });

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("button", { name: "Novo jogo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /RuneScape/ })).toHaveTextContent("2 contas · 1 servidor · 2 ativos");
    expect(screen.getByRole("link", { name: /Ragnarok/ })).toHaveTextContent("0 contas · 0 servidores · 1 ativo");
    expect(screen.getByRole("link", { name: /MapleStory/ })).toHaveTextContent("0 contas · 0 servidores · 0 ativos");
  });
});
