import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GamePage } from "@/pages/game";
import { GamesPage } from "@/pages/games";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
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
  PageHeader: ({ title, action }: { title: string; action?: React.ReactNode }) => (
    <header>
      <h1>{title}</h1>
      {action}
    </header>
  ),
}));

const fetcher = vi.mocked(apiFetch);

const data: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "Tibia", currencyAssetId: "gold" },
    { id: "g2", name: "Ragnarok", currencyAssetId: null },
  ],
  "/api/accounts": [
    { id: "a1", gameId: "g1", name: "Main" },
    { id: "a2", gameId: "g1", name: "Alt" },
  ],
  "/api/worlds": [{ id: "w1", gameId: "g1", name: "Antica" }],
  "/api/categories": [
    { id: "c1", name: "Item" },
    { id: "c2", name: "Character" },
  ],
  "/api/assets": [
    { id: "gold", gameId: "g1", categoryId: "c1", name: "Gold", isCurrency: true },
    { id: "x1", gameId: "g1", categoryId: "c1", name: "Magic Sword", isCurrency: false },
  ],
};

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function wrap(node: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {node}
    </QueryClientProvider>,
  );
}

describe("Games", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => (init?.method ? {} : (data[path] ?? [])));
  });

  it("lists each game with its counts and links to it", async () => {
    wrap(<GamesPage />);

    const tibia = await screen.findByRole("link", { name: /Tibia/ });

    expect(tibia).toHaveTextContent("2 accounts · 1 worlds · 2 assets");
    expect(tibia).toHaveAttribute("href", "/games/g1");
    expect(screen.getByRole("link", { name: /Ragnarok/ })).toHaveTextContent("0 accounts · 0 worlds · 0 assets");
  });

  it("creates a game from New game", async () => {
    wrap(<GamesPage />);

    await userEvent.click(await screen.findByRole("button", { name: "New game" }));
    await userEvent.type(screen.getByLabelText("Name"), "  Lineage ");
    await userEvent.click(screen.getByRole("button", { name: "Create game" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/games");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Lineage" });
  });

  it("shows the empty state with a way to create the first game", async () => {
    fetcher.mockImplementation(async () => []);
    wrap(<GamesPage />);

    expect(await screen.findByText("No games yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create your first game" })).toBeInTheDocument();
  });

  it("opens the tab from the URL", async () => {
    wrap(<GamePage gameId="g1" tab="worlds" onTabChange={vi.fn()} />);

    expect(await screen.findByRole("tab", { name: "Worlds" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Antica")).toBeInTheDocument();
  });

  it("reports the selected tab", async () => {
    const onTabChange = vi.fn();

    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={onTabChange} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Assets" }));

    expect(onTabChange).toHaveBeenCalledWith("assets");
  });

  it("adds an account with the game id", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await userEvent.type(await screen.findByLabelText("New account name"), "Bank");
    await userEvent.click(screen.getByRole("button", { name: "Add account" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/accounts");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ gameId: "g1", name: "Bank" });
  });

  it("renames an account", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Rename Main" }));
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

    expect(await screen.findByRole("alert")).toHaveTextContent("in use");
    expect(screen.getByText("Main")).toBeInTheDocument();
  });

  it("creates an asset with a category", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    await userEvent.type(await screen.findByLabelText("New asset name"), "Fire Axe");
    await userEvent.click(screen.getByRole("button", { name: "Add asset" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ gameId: "g1", name: "Fire Axe", categoryId: "c1" });
  });

  it("changes an asset's category", async () => {
    wrap(<GamePage gameId="g1" tab="assets" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("combobox", { name: "Category of Magic Sword" }));
    await userEvent.click(await screen.findByRole("option", { name: "Character" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/assets/x1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ categoryId: "c2" });
  });

  it("shows the currency, links to the dashboard, and changes the currency", async () => {
    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    expect(await screen.findByText("Gold")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View dashboard" })).toHaveAttribute("href", "/dashboard?gameId=g1");

    await userEvent.click(screen.getByRole("button", { name: "Change" }));
    await userEvent.click(await screen.findByRole("combobox", { name: "Currency asset" }));
    await userEvent.click(await screen.findByRole("option", { name: "Magic Sword" }));
    await userEvent.click(screen.getByRole("button", { name: "Save currency" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/games/g1/currency");
    expect(mutations()[0]?.[1]?.method).toBe("PUT");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ assetId: "x1" });
  });

  it("shows the API message when the currency cannot change", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "PUT") {
        throw new ApiRequestError(409, { code: "CONFLICT", message: "The currency has transactions" });
      }

      return data[path] ?? [];
    });

    wrap(<GamePage gameId="g1" tab="accounts" onTabChange={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Change" }));
    await userEvent.click(await screen.findByRole("combobox", { name: "Currency asset" }));
    await userEvent.click(await screen.findByRole("option", { name: "Magic Sword" }));
    await userEvent.click(screen.getByRole("button", { name: "Save currency" }));

    expect(await screen.findByText("The currency has transactions")).toBeInTheDocument();
  });

  it("says when the game does not exist", async () => {
    wrap(<GamePage gameId="missing" tab="accounts" onTabChange={vi.fn()} />);

    expect(await screen.findByText(/Game not found/)).toBeInTheDocument();
  });
});
