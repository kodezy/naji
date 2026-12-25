import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AssetsList } from "@/components/games/assets-list";
import { TooltipProvider } from "@/components/ui/tooltip";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const CAKE = { id: "x1", gameId: "g1", categoryId: "c1", name: "Cake", referenceId: null };
const COIN = { id: "x2", gameId: "g1", categoryId: "c1", name: "Coin", referenceId: "i2" };

const catalog: Record<string, unknown> = {
  "/api/games": [{ id: "g1", name: "Tibia", referenceId: "r1" }],
  "/api/reference/games": [
    { id: "r1", slug: "tibia", names: { "en-US": "Tibia", "pt-BR": null }, itemCount: 60, serverCount: 0 },
  ],
  "/api/categories": [
    { id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: "rc1" },
    { id: "c2", gameId: "g1", name: "Gear", icon: "tag", referenceId: null },
  ],
  "/api/assets": [CAKE, COIN],
};

function item(id: string, name: string) {
  return { id, names: { "en-US": name, "pt-BR": null }, category: { id: "rc1", name: "Item", icon: "package" } };
}

const rows = [
  { name: "Axe", asset: null, item: item("i1", "Axe") },
  { name: "Cake", asset: CAKE, item: null },
  { name: "Coin", asset: COIN, item: item("i2", "Coin") },
];

function pageRequests() {
  return fetcher.mock.calls
    .filter(([path]) => path.startsWith("/api/games/g1/assets"))
    .map(([path]) => Object.fromEntries(new URLSearchParams(path.split("?")[1])));
}

function mutations() {
  return fetcher.mock.calls
    .filter(([, init]) => init?.method)
    .map(([path, init]) => [init?.method, path, init?.body && JSON.parse(String(init.body))]);
}

describe("assets of a known game", () => {
  beforeEach(async () => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method) {
        return { ...CAKE, id: "saved" };
      }

      if (path.startsWith("/api/games/g1/assets")) {
        const isMiss = path.includes("q=zzz");

        return { items: isMiss ? [] : rows, total: isMiss ? 0 : 60 };
      }

      return catalog[path] ?? [];
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TooltipProvider>
          <AssetsList gameId="g1" creating={false} onCreatingChange={vi.fn()} />
        </TooltipProvider>
      </QueryClientProvider>,
    );
    await screen.findByText("Axe");
  });

  it("shows known items beside the user's, one page at a time", async () => {
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Category for Axe" })).toHaveTextContent("Item");

    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(pageRequests().at(-1)).toMatchObject({ page: "2", pageSize: "25", locale: "en-US" }));

    await userEvent.type(screen.getByRole("searchbox", { name: "Search assets" }), "axe");
    await waitFor(() => expect(pageRequests().at(-1)).toMatchObject({ page: "1", q: "axe" }));
  });

  it("offers to clear a search that finds nothing", async () => {
    const search = screen.getByRole("searchbox", { name: "Search assets" });

    await userEvent.type(search, "zzz");
    await userEvent.click(await screen.findByRole("button", { name: "Clear search" }));

    expect(search).toHaveValue("");
    expect(await screen.findByText("Axe")).toBeInTheDocument();
  });

  it("creates the record when a known item is renamed", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Edit Axe" }));
    const name = screen.getByRole("textbox", { name: "Rename asset" });

    await userEvent.clear(name);
    await userEvent.type(name, "Big Axe{Enter}");
    await waitFor(() => expect(mutations()).toHaveLength(2));

    expect(mutations()).toEqual([
      ["POST", "/api/assets", { gameId: "g1", referenceId: "i1", locale: "en-US" }],
      ["PATCH", "/api/assets/saved", { name: "Big Axe" }],
    ]);
  });

  it("updates the user's own record in place when its category changes", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Category for Coin" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("radio", { name: "Gear" }));
    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()).toEqual([["PATCH", "/api/assets/x2", { categoryId: "c2" }]]);
  });

  it("offers Delete only for assets that would leave the list", () => {
    expect(screen.getAllByRole("button", { name: /^Delete/ }).map((button) => button.ariaLabel)).toEqual([
      "Delete Cake",
    ]);
  });
});
