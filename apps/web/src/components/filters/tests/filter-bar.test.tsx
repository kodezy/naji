import { MAX_FILTER_IDS } from "@naji/schemas";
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
import { afterEach, describe, expect, it, vi } from "vitest";

import { FilterBar } from "../filter-bar";
import { filterSearchSchema } from "@/shared/filters/search";
import { setLocale } from "@/shared/i18n/store";

const CATALOGS = {
  serviceCategories: [],
  games: [
    { id: "g1", name: "RuneScape", referenceId: null },
    { id: "g2", name: "Ragnarok", referenceId: null },
  ],
  accounts: [
    { id: "a1", gameId: "g1", name: "Main" },
    { id: "a2", gameId: "g2", name: "Bank" },
  ],
  servers: [
    { id: "w1", gameId: "g1", name: "World 301", referenceId: null },
    { id: "w2", gameId: "g2", name: "Chaos", referenceId: null },
  ],
  categories: [{ id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null }],
  assets: [
    { id: "x1", gameId: "g1", categoryId: "c1", name: "Sword", referenceId: null },
    { id: "x2", gameId: "g2", categoryId: "c2", name: "Sword", referenceId: null },
  ],
  customers: [{ id: "u1", name: "Ana", phone: null, communities: [] }],
  communities: [{ id: "m1", name: "Guild", icon: "headset", link: null, note: null }],
};

type BarOptions = {
  catalogs?: Partial<Record<keyof typeof CATALOGS, unknown[] | null>>;
  placeholderAccounts?: (typeof CATALOGS)["accounts"];
  recoverEmpty?: boolean;
};

function renderBar(url: string, { catalogs, placeholderAccounts, recoverEmpty }: BarOptions = {}) {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: () => <FilterBar recoverEmpty={recoverEmpty} />,
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  client.setQueryDefaults(["accounts"], { placeholderData: placeholderAccounts });

  for (const [key, rows] of Object.entries({ ...CATALOGS, ...catalogs })) {
    if (rows) {
      client.setQueryData([key], rows);
    }
  }

  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
}

afterEach(() => vi.unstubAllGlobals());

describe("FilterBar", () => {
  it("records an explicit scope even when it contains every registered game", async () => {
    const user = userEvent.setup();
    const router = renderBar("/?gameId=g1&accountId=a1&serverId=w1&assetId=x1&categoryId=c1");

    await user.click(await screen.findByRole("combobox", { name: "Game" }));
    await user.click(await screen.findByRole("option", { name: "Ragnarok" }));

    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        gameId: "g1,g2",
        accountId: "a1",
        serverId: "w1",
        assetId: "x1",
        categoryId: "c1",
      }),
    );
    expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("2 games selected");
  });

  it("narrows all dimensions in one entry, keeps unrelated filters and resets pagination", async () => {
    const user = userEvent.setup();
    const router = renderBar(
      "/?gameId=g1,g2&accountId=a1,a2&serverId=w1&assetId=x1&categoryId=c1&q=sword&customerId=u1&from=2026-11-01&page=2",
    );
    const previous = {
      gameId: "g1,g2",
      accountId: "a1,a2",
      serverId: "w1",
      assetId: "x1",
      categoryId: "c1",
      q: "sword",
      customerId: "u1",
      from: "2026-11-01",
      page: 2,
    };
    const narrowed = { gameId: "g2", accountId: "a2", q: "sword", customerId: "u1", from: "2026-11-01" };

    await user.click(await screen.findByRole("combobox", { name: "Game" }));
    await user.click(await screen.findByRole("option", { name: "RuneScape" }));

    await waitFor(() => expect(router.state.location.search).toEqual(narrowed));

    act(() => router.history.back());
    await waitFor(() => expect(router.state.location.search).toEqual(previous));
    act(() => router.history.forward());
    await waitFor(() => expect(router.state.location.search).toEqual(narrowed));
  });

  it("widens to all games and retains compatible filters", async () => {
    const user = userEvent.setup();
    const router = renderBar("/?gameId=g1&serverId=w1&customerId=u1&page=2");

    await user.click(await screen.findByRole("combobox", { name: "Game" }));
    await user.click(await screen.findByRole("button", { name: "Clear game" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ serverId: "w1", customerId: "u1" }));
    expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("All games");
  });

  it("canonicalizes duplicates and prunes only proven ownership mismatches on incoming URLs", async () => {
    const router = renderBar("/?gameId=g2,g2&assetId=x1,x2,x9&expanded=trade&page=2");

    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        gameId: "g2",
        assetId: "x2,x9",
        expanded: "trade",
        page: 2,
      }),
    );
    expect(router.history.canGoBack()).toBe(false);
  });

  it("defers scope changes until ownership can be resolved", async () => {
    const user = userEvent.setup();
    const result = Promise.withResolvers<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => result.promise),
    );
    const router = renderBar("/?accountId=a1", { catalogs: { accounts: null } });

    await user.click(await screen.findByRole("combobox", { name: "Game" }));
    await user.click(await screen.findByRole("option", { name: "Ragnarok" }));

    expect(screen.getByRole("status")).toHaveTextContent("Waiting for filters to load");
    expect(router.state.location.search).toEqual({ accountId: "a1" });

    act(() => result.resolve(Response.json(CATALOGS.accounts)));
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g2" }));
    act(() => router.history.back());
    await waitFor(() => expect(router.state.location.search).toEqual({ accountId: "a1" }));
  });

  it("preserves ownership-dependent values through a provisional catalog and retries the scope change", async () => {
    const user = userEvent.setup();
    const result = Promise.withResolvers<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValueOnce(result.promise).mockResolvedValueOnce(Response.json(CATALOGS.accounts)),
    );
    const router = renderBar("/?gameId=g1,g2&accountId=a1", {
      catalogs: { accounts: null },
      placeholderAccounts: CATALOGS.accounts,
    });

    await user.click(await screen.findByRole("combobox", { name: "Game" }));
    await user.click(await screen.findByRole("option", { name: "RuneScape" }));
    expect(router.state.location.search).toEqual({ gameId: "g1,g2", accountId: "a1" });

    act(() => result.resolve(new Response(null, { status: 500 })));
    await user.click(await screen.findByRole("button", { name: "Retry loading filters" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g2" }));
  });

  it("keeps stale explicit IDs restrictive and lets them be removed individually", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.withResolvers<Response>().promise),
    );
    const router = renderBar("/?gameId=missing1,missing2&accountId=a1", { catalogs: { accounts: null } });

    expect(await screen.findByRole("combobox", { name: "Game" })).toHaveTextContent("2 games selected");

    await user.click(screen.getByRole("combobox", { name: "Game" }));
    await user.click(await screen.findByRole("option", { name: "Unavailable game (missing1)" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "missing2", accountId: "a1" }));
    expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("Unavailable game (missing2)");
  });

  it.each([
    { games: [], expected: "No games", disabled: true },
    { games: [CATALOGS.games[0]], expected: "RuneScape", disabled: false },
    { games: CATALOGS.games, expected: "All games", disabled: false },
  ])("shows $expected without writing a game filter", async ({ games, expected, disabled }) => {
    const router = renderBar("/", { catalogs: { games } });
    const game = await screen.findByRole("combobox", { name: "Game" });

    expect(game).toHaveTextContent(expected);
    expect(game).toHaveProperty("disabled", disabled);
    expect(router.state.location.search).toEqual({});
  });

  it("enforces the shared selection maximum without preventing removals", async () => {
    const ids = Array.from({ length: MAX_FILTER_IDS }, (_, index) => `g${index + 10}`);
    const games = [
      ...ids.map((id) => ({ id, name: id, referenceId: null })),
      { id: "g1", name: "RuneScape", referenceId: null },
    ];
    const user = userEvent.setup();
    const router = renderBar(`/?gameId=${ids.join(",")}`, { catalogs: { games } });

    await user.click(await screen.findByRole("combobox", { name: "Game" }));

    expect(await screen.findByRole("option", { name: "RuneScape" })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("option", { name: ids[0] }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: ids.slice(1).join(",") }));
    expect(screen.getByRole("option", { name: "RuneScape" })).toHaveAttribute("aria-disabled", "false");
  });

  it("searches the game subtitle and shows the same selected item in the control and chip", async () => {
    const user = userEvent.setup();
    const router = renderBar("/");
    await user.click(await screen.findByRole("button", { name: "Filters" }));
    await user.click(await screen.findByRole("combobox", { name: "Asset" }));

    expect(screen.getByRole("option", { name: "Sword · RuneScape" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Sword · Ragnarok" })).toBeInTheDocument();
    await user.type(screen.getByRole("combobox", { name: "Search asset" }), "Ragnarok");
    expect(screen.queryByRole("option", { name: "Sword · RuneScape" })).not.toBeInTheDocument();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(router.state.location.search).toEqual({ assetId: "x2" }));
    expect(screen.getByRole("option", { name: "Sword · Ragnarok" })).toHaveAccessibleDescription("Selected");

    await user.keyboard("{Escape}");
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Sword · Ragnarok");
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Remove Asset Sword · Ragnarok" })).toBeInTheDocument();
  });

  it("limits options to a single game and omits the game subtitle", async () => {
    const user = userEvent.setup();
    renderBar("/?gameId=g2");

    await user.click(await screen.findByRole("button", { name: "Filters" }));
    await user.click(await screen.findByRole("combobox", { name: "Account" }));

    expect(await screen.findByRole("option", { name: "Bank" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Main|Bank · Ragnarok/ })).not.toBeInTheDocument();
  });

  it("filters by community with the communities of the user, whatever the game", async () => {
    const user = userEvent.setup();
    const router = renderBar("/?gameId=g1&communityId=m1");

    expect(await screen.findByRole("list", { name: "Active filters" })).toHaveTextContent("CommunityGuild");

    await user.click(screen.getByRole("button", { name: "Remove Community Guild" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
  });

  it("clears secondary controls and the period while preserving the game and search text", async () => {
    const user = userEvent.setup();
    const router = renderBar(
      "/?gameId=g1&accountId=a1&customerId=u1&communityId=m1&from=2026-11-01&to=2026-11-30&q=sword&page=2",
    );

    await user.click(await screen.findByRole("button", { name: "Clear filters" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1", q: "sword" }));
  });

  it("recovers an empty view by clearing other filters before Game", async () => {
    const user = userEvent.setup();
    const router = renderBar("/?gameId=g1&assetId=x1&q=sword", { recoverEmpty: true });

    await user.click(await screen.findByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
    await user.click(await screen.findByRole("button", { name: "Clear game" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
  });

  it("keeps Game on the mobile toolbar and secondary controls and counts in the sheet", async () => {
    const user = userEvent.setup();
    const width = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });

    try {
      const router = renderBar("/?gameId=g1&customerId=u1");

      expect(await screen.findByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape");
      expect(screen.getByRole("button", { name: "Filters" })).toHaveTextContent("1");
      expect(screen.queryByRole("button", { name: "Remove Game RuneScape" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Filters" }));

      const sheet = await screen.findByRole("dialog", { name: "Filters" });
      expect(within(sheet).queryByRole("combobox", { name: "Game" })).not.toBeInTheDocument();
      await user.click(within(sheet).getByRole("button", { name: "Clear filters" }));

      await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
      await user.keyboard("{Escape}");
      expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus();
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    }
  });

  it("localizes the scope label and selected games count", async () => {
    renderBar("/?gameId=g1,g2");
    await screen.findByRole("combobox", { name: "Game" });
    act(() => setLocale("pt-BR"));

    expect(await screen.findByRole("combobox", { name: "Jogo" })).toHaveTextContent("2 jogos selecionados");
  });
});
