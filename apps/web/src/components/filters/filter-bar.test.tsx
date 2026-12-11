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

import { FilterBar } from "./filter-bar";
import { FilterSheet } from "./filter-sheet";
import { filterSearchSchema } from "@/shared/filters/search";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/hooks/use-catalog", () => ({
  useGames: () => ({
    data: [
      { id: "g1", name: "Tibia" },
      { id: "g2", name: "Ragnarok" },
    ],
  }),
  useAccounts: () => ({
    data: [
      { id: "a1", gameId: "g1", name: "Main" },
      { id: "a2", gameId: "g2", name: "Bank" },
    ],
  }),
  useServers: () => ({
    data: [
      { id: "w1", gameId: "g1", name: "Antica" },
      { id: "w2", gameId: "g2", name: "Chaos" },
    ],
  }),
  useCategories: () => ({ data: [{ id: "c1", gameId: "g1", name: "Item", icon: "package" }] }),
  useAssets: () => ({
    data: [
      { id: "x1", gameId: "g1", categoryId: "c1", name: "Sword" },
      { id: "x2", gameId: "g2", categoryId: "c1", name: "Sword" },
    ],
  }),
  useCustomers: () => ({ data: [{ id: "u1", name: "Ana", phone: null }] }),
}));

function renderBar(url: string) {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: () => (
      <>
        <FilterSheet />
        <FilterBar />
      </>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(<RouterProvider router={router} />);

  return router;
}

async function openFilters() {
  await userEvent.click(await screen.findByRole("button", { name: /Filters/ }));
}

describe("FilterBar", () => {
  it("adds a second game to the selection and keeps the dependents of both", async () => {
    const router = renderBar("/?gameId=g1&accountId=a1&serverId=w1&assetId=x1&categoryId=c1");

    await openFilters();
    await userEvent.click(await screen.findByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "Ragnarok" }));

    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        gameId: "g1,g2",
        accountId: "a1",
        serverId: "w1",
        assetId: "x1",
        categoryId: "c1",
      }),
    );
  });

  it("drops the dependents of a game that leaves the selection", async () => {
    const router = renderBar("/?gameId=g1,g2&accountId=a1,a2&serverId=w1&assetId=x1&categoryId=c1");

    await openFilters();
    await userEvent.click(await screen.findByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "Tibia" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g2", accountId: "a2" }));
  });

  it("drops the last game's server when clearing the Game control", async () => {
    const router = renderBar("/?gameId=g1&serverId=w1&customerId=u1");

    await openFilters();
    await userEvent.click(await screen.findByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "Tibia" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ customerId: "u1" }));
  });

  it("drops only the removed game's server when removing a Game chip", async () => {
    const router = renderBar("/?gameId=g1,g2&serverId=w1,w2");

    await userEvent.click(await screen.findByRole("button", { name: "Remove Game Tibia" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g2", serverId: "w2" }));
  });

  it("selects several values in one filter and shows the count", async () => {
    const router = renderBar("/");

    await openFilters();
    await userEvent.click(await screen.findByRole("combobox", { name: "Account" }));
    await userEvent.click(await screen.findByRole("option", { name: "Main" }));
    await userEvent.click(await screen.findByRole("option", { name: "Bank" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ accountId: "a1,a2" }));
    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("2");
    expect(screen.getByRole("option", { name: "Main" })).toHaveAttribute("data-checked", "true");

    await userEvent.click(screen.getByRole("option", { name: "Main" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ accountId: "a2" }));
  });

  it("names the game when an asset name exists in more than one game", async () => {
    renderBar("/");

    await openFilters();
    await userEvent.click(await screen.findByRole("combobox", { name: "Asset" }));

    expect(await screen.findByRole("option", { name: "Sword · Tibia" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Sword · Ragnarok" })).toBeInTheDocument();
  });

  it("limits the game-bound options to the selected games", async () => {
    renderBar("/?gameId=g2");

    await openFilters();
    await userEvent.click(await screen.findByRole("combobox", { name: "Account" }));

    expect(await screen.findByRole("option", { name: "Bank" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Main" })).not.toBeInTheDocument();
  });

  it("shows the active count and a removable chip per value beside the button on desktop", async () => {
    const router = renderBar("/?gameId=g1,g2&customerId=u1");

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("Tibia")).toBeInTheDocument();
    expect(screen.getByText("Ragnarok")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Filters/ })).toHaveTextContent("2");

    await userEvent.click(screen.getByRole("button", { name: "Remove Game Tibia" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g2", customerId: "u1" }));

    await userEvent.click(screen.getByRole("button", { name: "Remove Customer Ana" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g2" }));
  });

  it("clears every filter but keeps the search text", async () => {
    const router = renderBar("/?gameId=g1&accountId=a1&customerId=u1&from=2026-11-01&to=2026-11-30&q=sword&page=2");

    await userEvent.click(await screen.findByRole("button", { name: "Clear filters" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ q: "sword" }));
  });

  it("shows a removable chip per active filter on mobile", async () => {
    const width = window.innerWidth;

    Object.defineProperty(window, "innerWidth", { configurable: true, value: 500 });

    try {
      const router = renderBar("/?gameId=g1&customerId=u1");

      expect(await screen.findByText("Ana")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Filters/ })).toHaveTextContent("2");

      await userEvent.click(screen.getByRole("button", { name: "Remove Customer Ana" }));

      await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    }
  });

  it("keeps the game-bound filters usable before a game is chosen", async () => {
    renderBar("/");

    await openFilters();

    for (const name of ["Account", "Server", "Asset", "Customer"]) {
      expect(await screen.findByRole("combobox", { name })).toBeEnabled();
    }
  });

  it("switches the filter copy when Brasil is chosen", async () => {
    renderBar("/");

    await openFilters();

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("combobox", { name: "Jogo" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Ativo" })).toHaveTextContent("Todos os ativos");
  });
});
