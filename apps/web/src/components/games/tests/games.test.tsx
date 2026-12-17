import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GamePage } from "@/pages/game";
import { GamesPage } from "@/pages/games";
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
    { id: "g1", name: "Tibia" },
    { id: "g2", name: "Ragnarok" },
    { id: "g4", name: "MapleStory" },
  ],
  "/api/accounts": [
    { id: "a1", gameId: "g1", name: "Main" },
    { id: "a2", gameId: "g1", name: "Alt" },
  ],
  "/api/servers": [{ id: "w1", gameId: "g1", name: "Antica" }],
  "/api/categories": [
    { id: "c1", gameId: "g1", name: "Item", icon: "package" },
    { id: "c2", gameId: "g1", name: "Character", icon: "user-round" },
    { id: "c3", gameId: "g1", name: "Currency", icon: "coins" },
  ],
  "/api/service-types": [
    { id: "s1", gameId: "g1", name: "Hunt" },
    { id: "s2", gameId: "g1", name: "Quest" },
    { id: "s3", gameId: "g2", name: "Escort" },
  ],
  "/api/assets": [
    { id: "gold", gameId: "g1", categoryId: "c3", name: "Gold" },
    { id: "x1", gameId: "g1", categoryId: "c1", name: "Magic Sword" },
    { id: "zeny", gameId: "g2", categoryId: "c1", name: "Zeny" },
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

    const tibia = await screen.findByRole("link", { name: /Tibia/ });

    expect(tibia).toHaveTextContent("2 accounts · 1 server · 2 assets");
    expect(tibia).toHaveAttribute("href", "/games/g1");
    expect(screen.getByRole("link", { name: /Ragnarok/ })).toHaveTextContent("0 accounts · 0 servers · 1 asset");
    expect(screen.getByRole("link", { name: /MapleStory/ })).toHaveTextContent("0 accounts · 0 servers · 0 assets");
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
      init?.method ? { id: "g3", name: "Ragnarok" } : (data[path] ?? []),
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
    expect(await screen.findByText("Antica")).toBeInTheDocument();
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

    expect(await within(serversPanel).findByText("Antica")).toBeInTheDocument();
    expect(fetcher.mock.calls.filter(([path]) => path === "/api/servers")).toHaveLength(1);
  });

  it("shows each catalog tab with only its text label", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    for (const name of ["Accounts", "Servers", "Categories", "Assets"]) {
      const tab = await screen.findByRole("tab", { name });

      expect(tab.querySelector("svg")).toBeNull();
    }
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

    await userEvent.click(await screen.findByRole("button", { name: "Category for Magic Sword" }));
    await userEvent.click(await screen.findByRole("radio", { name: "Character" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/assets/x1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ categoryId: "c2" });
  });

  it("shows a currency asset as its category", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    expect(await screen.findByText("Gold")).toBeInTheDocument();
    expect(screen.getByText("Currency")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Category for Gold" })).toHaveTextContent("Currency");
  });

  it("renames the game from the page title", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Rename Tibia" }));
    await userEvent.clear(screen.getByLabelText("Game name"));
    await userEvent.type(screen.getByLabelText("Game name"), "Tibia Classic{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/games/g1");
    expect(mutations()[0]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Tibia Classic" });
  });

  it("lists the game's categories", async () => {
    wrap(<GamePage gameId="g1" tab="categories" onTabChange={vi.fn()} />);

    expect(await screen.findByText("Item")).toBeInTheDocument();
    expect(screen.getByText("Character")).toBeInTheDocument();
    expect(screen.getByText("Currency")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Assets" })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Services" })).getByText("Hunt")).toBeInTheDocument();
    expect(screen.queryByText("Escort")).not.toBeInTheDocument();
  });

  it("opens the matching dialog from each section's New category action", async () => {
    wrap(<GamePage gameId="g1" tab="categories" onTabChange={vi.fn()} />);

    await screen.findByText("Hunt");

    const assets = screen.getByRole("region", { name: "Assets" });
    const services = screen.getByRole("region", { name: "Services" });

    await userEvent.click(within(assets).getByRole("button", { name: "New category" }));
    expect(await screen.findByRole("dialog", { name: "New asset category" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(within(services).getByRole("button", { name: "New category" }));
    expect(await screen.findByRole("dialog", { name: "New service category" })).toBeInTheDocument();
  });

  it("creates and renames a service category in its own game", async () => {
    fetcher.mockImplementation(async (path, init) =>
      init?.method ? { id: "s9", gameId: "g1", name: "Saved" } : (data[path] ?? []),
    );
    fetcher.mockImplementation(async (path, init) =>
      init?.method ? { id: "s9", gameId: "g1", name: "Saved" } : (data[path] ?? []),
    );
    wrap(<GamePage gameId="g1" tab="categories" onTabChange={vi.fn()} />);

    await screen.findByText("Hunt");
    await userEvent.click(
      within(screen.getByRole("region", { name: "Services" })).getByRole("button", { name: "New category" }),
    );
    await userEvent.type(await screen.findByLabelText("Name"), "Dungeon");
    await userEvent.click(screen.getByRole("button", { name: "Create category" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));
    expect(mutations()[0]?.[0]).toBe("/api/service-types");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ gameId: "g1", name: "Dungeon" });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Edit Hunt" }));
    await userEvent.clear(screen.getByLabelText("Rename service category"));
    await userEvent.type(screen.getByLabelText("Rename service category"), "Raid{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(2));
    expect(mutations()[1]?.[0]).toBe("/api/service-types/s1");
    expect(mutations()[1]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(mutations()[1]?.[1]?.body))).toEqual({ name: "Raid" });
  });

  it("refuses to delete a service category that is in use and says why", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "DELETE") {
        throw new ApiRequestError(409, { code: "IN_USE", message: "The service category is in use" });
      }

      return init?.method ? {} : (data[path] ?? []);
    });
    wrap(<GamePage gameId="g1" tab="categories" onTabChange={vi.fn()} />);

    await screen.findByText("Hunt");
    await userEvent.click(screen.getByRole("button", { name: "Delete Hunt" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));

    expect(await screen.findByText(/Category not deleted/)).toBeInTheDocument();
    expect(screen.getByText("Hunt")).toBeInTheDocument();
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
    expect(screen.getByRole("link", { name: /Tibia/ })).toHaveTextContent("2 contas · 1 servidor · 2 ativos");
    expect(screen.getByRole("link", { name: /Ragnarok/ })).toHaveTextContent("0 contas · 0 servidores · 1 ativo");
    expect(screen.getByRole("link", { name: /MapleStory/ })).toHaveTextContent("0 contas · 0 servidores · 0 ativos");
  });
});
