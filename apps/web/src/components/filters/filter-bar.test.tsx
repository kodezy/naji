import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FilterBar } from "./filter-bar";
import { FilterSheet } from "./filter-sheet";
import { filterSearchSchema } from "@/shared/filters/search";

vi.mock("@/hooks/use-catalog", () => ({
  useGames: () => ({
    data: [
      { id: "g1", name: "Tibia", currencyAssetId: null },
      { id: "g2", name: "Ragnarok", currencyAssetId: null },
    ],
  }),
  useAccounts: () => ({ data: [{ id: "a1", gameId: "g1", name: "Main" }] }),
  useWorlds: () => ({ data: [{ id: "w1", gameId: "g1", name: "Antica" }] }),
  useCategories: () => ({ data: [{ id: "c1", name: "Item" }] }),
  useAssets: () => ({ data: [{ id: "x1", gameId: "g1", categoryId: "c1", name: "Sword", isCurrency: false }] }),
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
  it("writes the game to the URL and clears the filters that depend on it", async () => {
    const router = renderBar("/?gameId=g1&accountId=a1&worldId=w1&assetId=x1&categoryId=c1");

    await openFilters();
    await userEvent.click(await screen.findByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "Ragnarok" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g2", categoryId: "c1" }));
  });

  it("shows the active count and a removable chip beside the button on desktop", async () => {
    const router = renderBar("/?gameId=g1&customerId=u1");

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Filters/ })).toHaveTextContent("2");

    await userEvent.click(screen.getByRole("button", { name: "Remove Customer filter" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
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

      await userEvent.click(screen.getByRole("button", { name: "Remove Customer filter" }));

      await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    }
  });

  it("disables the game-bound filters until a game is chosen", async () => {
    renderBar("/");

    await openFilters();

    expect(await screen.findByRole("combobox", { name: "Account" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "World" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Asset" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Customer" })).toBeEnabled();
  });
});
