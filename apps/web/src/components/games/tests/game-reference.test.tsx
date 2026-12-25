import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GameReference } from "@/components/games/game-reference";
import { Toaster } from "@/components/ui/sonner";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

const fetcher = vi.mocked(apiFetch);
const custom = { id: "g1", name: "My Tibia", referenceId: null };
const linked = { ...custom, referenceId: "r1" };

const TIBIA = {
  id: "r1",
  slug: "tibia",
  names: { "en-US": "Tibia", "pt-BR": null },
  sources: [
    { name: "TibiaWiki", url: "https://tibia.fandom.com" },
    { name: "TibiaData", url: "https://tibiadata.com" },
  ],
  itemCount: 4933,
  serverCount: 90,
};

function respond(knownGames: unknown[], write: () => unknown = () => undefined) {
  fetcher.mockImplementation(async (path, init) => {
    if (init?.method) {
      return write();
    }

    return path === "/api/reference/games" ? knownGames : [];
  });
}

function renderReference(game: typeof custom | typeof linked) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GameReference game={game} />
      <Toaster />
    </QueryClientProvider>,
  );
}

const writes = () => fetcher.mock.calls.filter(([, init]) => init?.method);

async function linkToTibia() {
  await userEvent.click(await screen.findByRole("button", { name: "Link to a known game" }));
  await userEvent.click(await screen.findByRole("option", { name: "Tibia" }));
}

describe("GameReference", () => {
  beforeEach(() => fetcher.mockReset());

  it("links a custom game and says how many records matched", async () => {
    respond([TIBIA], () => ({ game: linked, attached: 12 }));
    renderReference(custom);
    await linkToTibia();

    expect(await screen.findByText("12 records matched")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(writes()).toEqual([["/api/games/g1/reference", { method: "PUT", body: JSON.stringify({ gameId: "r1" }) }]]);
  });

  it("says when no record matched", async () => {
    respond([TIBIA], () => ({ game: linked, attached: 0 }));
    renderReference(custom);
    await linkToTibia();

    expect(await screen.findByText("Game linked. No records matched by name.")).toBeInTheDocument();
  });

  it("offers no custom game while linking", async () => {
    respond([TIBIA]);
    renderReference(custom);
    await userEvent.click(await screen.findByRole("button", { name: "Link to a known game" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Search game" }), "Lineage");

    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(screen.getByText("No games found.")).toBeInTheDocument();
  });

  it("keeps the dialog open and explains a refused link", async () => {
    respond([TIBIA], () => {
      throw new ApiRequestError(409, { code: "CONFLICT", message: "Conflict" });
    });
    renderReference(custom);
    await linkToTibia();

    expect(await screen.findByText(/^Game not linked: /)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("offers no link when there are no known games", async () => {
    respond([]);
    renderReference(custom);
    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("credits each source of a linked game", async () => {
    respond([TIBIA]);
    renderReference(linked);

    expect(await screen.findByRole("link", { name: "TibiaWiki" })).toHaveAttribute("href", "https://tibia.fandom.com");
    expect(screen.getByText(/^Names from/)).toHaveTextContent("Names from TibiaWiki and TibiaData");
    expect(screen.getByRole("link", { name: "Credits" })).toHaveAttribute("href", "/credits");
  });

  it("unlinks after confirming that the records stay", async () => {
    respond([TIBIA]);
    renderReference(linked);
    await userEvent.click(await screen.findByRole("button", { name: "Unlink" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Unlink My Tibia?" });

    expect(dialog).toHaveTextContent("All your records stay. Only the suggestions stop.");

    await userEvent.click(within(dialog).getByRole("button", { name: "Unlink" }));

    expect(await screen.findByText("Game unlinked")).toBeInTheDocument();
    expect(writes()).toEqual([["/api/games/g1/reference", { method: "DELETE" }]]);
  });

  it("still unlinks a game whose known game is no longer offered", async () => {
    respond([]);
    renderReference(linked);

    expect(await screen.findByRole("button", { name: "Unlink" })).toBeInTheDocument();
    expect(screen.queryByText(/Names from/)).not.toBeInTheDocument();
  });
});
