import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { AssetsList } from "@/features/catalog/games/components/assets-list";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const CAKE = { id: "x1", gameId: "g1", categoryId: "c1", name: "Cake", referenceId: null };
const COIN = { id: "x2", gameId: "g1", categoryId: "c1", name: "Coin", referenceId: "i2" };

const catalog: Record<string, unknown> = {
  "/api/games": [{ id: "g1", name: "RuneScape", referenceId: "r1" }],
  "/api/categories": [
    { id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: "rc1" },
    { id: "c2", gameId: "g1", name: "Gear", icon: "tag", referenceId: null },
  ],
  "/api/assets": [CAKE, COIN, { ...CAKE, id: "x3", gameId: "g2", name: "Elsewhere" }],
};

function mutations() {
  return fetcher.mock.calls
    .filter(([, init]) => init?.method)
    .map(([path, init]) => [init?.method, path, init?.body && JSON.parse(String(init.body))]);
}

describe("assets of a known game", () => {
  beforeEach(async () => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => (init?.method ? COIN : (catalog[path] ?? [])));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TooltipProvider>
          <AssetsList gameId="g1" creating={false} onCreatingChange={vi.fn()} />
        </TooltipProvider>
      </QueryClientProvider>,
    );
    await screen.findByText("Coin");
  });

  it("lists only the user's assets of the game, each one removable", () => {
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /^Delete/ }).map((button) => button.ariaLabel)).toEqual([
      "Delete Cake",
      "Delete Coin",
    ]);
  });

  it("renames a known asset in place", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Edit Coin" }));
    const name = screen.getByRole("textbox", { name: "Rename asset" });

    await userEvent.clear(name);
    await userEvent.type(name, "Platinum Token{Enter}");
    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()).toEqual([["PATCH", "/api/assets/x2", { name: "Platinum Token" }]]);
  });

  it("changes a known asset's category in place", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Category for Coin" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("radio", { name: "Gear" }));
    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()).toEqual([["PATCH", "/api/assets/x2", { categoryId: "c2" }]]);
  });
});
