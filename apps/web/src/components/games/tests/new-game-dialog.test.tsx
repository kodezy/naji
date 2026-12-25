import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NewGameDialog } from "@/components/games/new-game-dialog";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ to, params, children }: { to: string; params: { gameId: string }; children: React.ReactNode }) => (
    <a href={to.replace("$gameId", params.gameId)}>{children}</a>
  ),
}));

const fetcher = vi.mocked(apiFetch);
const onOpenChange = vi.fn();

const TIBIA = {
  id: "r1",
  slug: "tibia",
  names: { "en-US": "Tibia", "pt-BR": null },
  itemCount: 4933,
  serverCount: 2,
};
const CS2 = { ...TIBIA, id: "r2", slug: "cs2", names: { "en-US": "Counter-Strike 2", "pt-BR": null }, serverCount: 0 };

const data: Record<string, unknown> = {
  "/api/reference/games": [TIBIA, CS2],
  "/api/reference/games/r1/servers": [
    { id: "s1", name: "Antica" },
    { id: "s2", name: "Secura" },
  ],
};

function respond(routes: Record<string, unknown>, create: () => unknown = () => game("g1", "Tibia")) {
  fetcher.mockImplementation(async (path, init) => (init?.method ? create() : (routes[path] ?? [])));
}

function game(id: string, name: string) {
  return { id, name, referenceId: null };
}

function renderDialog() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewGameDialog open onOpenChange={onOpenChange} />
    </QueryClientProvider>,
  );
}

function sent() {
  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST");

  return post && JSON.parse(String(post[1]?.body));
}

function searchField() {
  return screen.getByRole("combobox", { name: "Search or type a new game" });
}

describe("NewGameDialog", () => {
  beforeEach(() => {
    fetcher.mockReset();
    navigate.mockReset();
    onOpenChange.mockReset();
    respond(data);
  });

  it("creates a known game with the ticked servers, by keyboard", async () => {
    renderDialog();
    await screen.findByRole("option", { name: "Tibia" });

    await userEvent.keyboard("tib{Enter}");

    expect(screen.getByLabelText("Name")).toHaveValue("Tibia");
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(screen.getByText("Includes categories and suggestions for 4,933 items.")).toBeInTheDocument();

    await userEvent.click(await screen.findByRole("combobox", { name: "Servers (optional)" }));
    await userEvent.click(screen.getByRole("option", { name: "Antica" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Create game" }));

    await waitFor(() => expect(navigate).toHaveBeenCalled());

    expect(sent()).toEqual({ name: "Tibia", reference: { gameId: "r1", serverIds: ["s1"], locale: "en-US" } });
  });

  it.each([
    { picked: ["Antica"], summary: "1 server" },
    { picked: ["Antica", "Secura"], summary: "2 servers" },
  ])("shows $summary on the server field", async ({ picked, summary }) => {
    renderDialog();
    await userEvent.click(await screen.findByRole("option", { name: "Tibia" }));
    const field = await screen.findByRole("combobox", { name: "Servers (optional)" });
    await userEvent.click(field);

    for (const name of picked) {
      await userEvent.click(screen.getByRole("option", { name }));
    }

    expect(field).toHaveTextContent(summary);
    expect(field).not.toHaveTextContent("No servers");
  });

  it("asks for no server when the game has none", async () => {
    renderDialog();
    await userEvent.click(await screen.findByRole("option", { name: "Counter-Strike 2" }));

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalledWith("/api/reference/games/r2/servers");
  });

  it("finds a game by its short name", async () => {
    renderDialog();
    await screen.findByRole("option", { name: "Tibia" });
    await userEvent.type(searchField(), "cs2");

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Counter-Strike 2",
      "Create 'cs2'",
    ]);
  });

  it("offers to create only a typed name that no known game has", async () => {
    renderDialog();
    await screen.findByRole("option", { name: "Tibia" });

    expect(screen.queryByRole("option", { name: /^Create/ })).not.toBeInTheDocument();

    await userEvent.type(searchField(), " TIBIA ");

    expect(screen.getAllByRole("option")).toHaveLength(1);

    await userEvent.type(searchField(), "{Backspace} Classic");

    expect(screen.getByRole("option", { name: "Create 'TIBIA Classic'" })).toBeInTheDocument();
  });

  it("creates a custom game from the typed name", async () => {
    renderDialog();
    await screen.findByRole("option", { name: "Tibia" });
    await userEvent.type(searchField(), "Private server{Enter}");

    expect(screen.getByLabelText("Name")).toHaveValue("Private server");

    await userEvent.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());

    expect(sent()).toEqual({ name: "Private server" });
  });

  it("returns to the list with the search kept", async () => {
    renderDialog();
    await screen.findByRole("option", { name: "Tibia" });
    await userEvent.type(searchField(), "tib");
    await userEvent.click(screen.getByRole("option", { name: "Tibia" }));
    await userEvent.click(screen.getByRole("button", { name: "Choose another game" }));

    expect(searchField()).toHaveValue("tib");
    expect(searchField()).toHaveFocus();
  });

  it("offers to open the game that already has the name", async () => {
    respond({ ...data, "/api/games": [game("g7", "tibia")] }, () => {
      throw new ApiRequestError(409, { code: "DUPLICATE_NAME", message: "Duplicate" });
    });
    renderDialog();
    await userEvent.click(await screen.findByRole("option", { name: "Tibia" }));
    await userEvent.click(screen.getByRole("button", { name: "Create game" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("A record with this name already exists.");
    expect(screen.getByRole("link", { name: "Open tibia" })).toHaveAttribute("href", "/games/g7");
    expect(screen.getByLabelText("Name")).toHaveValue("Tibia");

    await userEvent.type(screen.getByLabelText("Name"), " 2");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open tibia" })).not.toBeInTheDocument();
  });

  it("asks only for a name when the known games fail to load", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/reference/games") {
        throw new Error("offline");
      }

      return [];
    });
    renderDialog();

    expect(await screen.findByLabelText("Name")).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Choose another game" })).not.toBeInTheDocument();
  });

  it("speaks Portuguese and sends the language with the choice", async () => {
    setLocale("pt-BR");
    renderDialog();
    await userEvent.click(await screen.findByRole("option", { name: "Counter-Strike 2" }));

    expect(screen.getByText("Inclui categorias e sugestões de 4.933 itens.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Criar jogo" }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());

    expect(sent().reference.locale).toBe("pt-BR");
  });
});
