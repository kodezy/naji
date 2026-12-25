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

const data: Record<string, unknown> = { "/api/reference/games": [TIBIA, CS2] };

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

async function openPicker() {
  await waitFor(() => expect(fetcher).toHaveBeenCalledWith("/api/reference/games"));
  await userEvent.click(nameField());
  await screen.findByRole("option", { name: "Tibia" });
}

function nameField(name = "Name") {
  return screen.getByRole("combobox", { name });
}

function optionNames() {
  return screen.getAllByRole("option").map((option) => option.textContent);
}

describe("NewGameDialog", () => {
  beforeEach(() => {
    fetcher.mockReset();
    navigate.mockReset();
    onOpenChange.mockReset();
    respond(data);
  });

  it("starts with the list closed", () => {
    renderDialog();

    expect(nameField()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create game" })).toBeDisabled();
  });

  it("creates a known game by keyboard, without asking for anything else", async () => {
    renderDialog();
    expect(nameField()).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("option", { name: "Tibia" });
    await userEvent.keyboard("tib{Enter}");

    expect(nameField()).toHaveTextContent("Tibia");
    expect(
      screen.getByText("Includes servers, categories, services, and suggestions for 4,933 items."),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());

    expect(sent()).toEqual({ name: "Tibia", reference: { gameId: "r1", locale: "en-US" } });
  });

  it("does not promise servers for a game without them", async () => {
    renderDialog();
    await openPicker();
    await userEvent.click(screen.getByRole("option", { name: "Counter-Strike 2" }));

    expect(screen.getByText("Includes categories, services, and suggestions for 4,933 items.")).toBeInTheDocument();
  });

  it("finds a game by its short name", async () => {
    renderDialog();
    await openPicker();
    await userEvent.keyboard("cs2");

    expect(optionNames()).toEqual(["Counter-Strike 2", "Create 'cs2'"]);
  });

  it("offers to create only a typed name that no known game has", async () => {
    renderDialog();
    await openPicker();

    expect(optionNames()).toEqual(["Counter-Strike 2", "Tibia"]);

    await userEvent.keyboard(" TIBIA ");

    expect(optionNames()).toEqual(["Tibia"]);

    await userEvent.keyboard("{Backspace} Classic");

    expect(optionNames()).toEqual(["Create 'TIBIA Classic'"]);
  });

  it("creates a custom game from the typed name, even after picking a known one", async () => {
    renderDialog();
    await openPicker();
    await userEvent.click(screen.getByRole("option", { name: "Tibia" }));
    await userEvent.click(nameField());
    await userEvent.keyboard("Private server{Enter}");

    expect(nameField()).toHaveTextContent("Private server");
    expect(screen.queryByText(/^Includes/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());

    expect(sent()).toEqual({ name: "Private server" });
  });

  it("offers to open the game that already has the name", async () => {
    respond({ ...data, "/api/games": [game("g7", "tibia")] }, () => {
      throw new ApiRequestError(409, { code: "DUPLICATE_NAME", message: "Duplicate" });
    });
    renderDialog();
    await openPicker();
    await userEvent.click(screen.getByRole("option", { name: "Tibia" }));
    await userEvent.click(screen.getByRole("button", { name: "Create game" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("A record with this name already exists.");
    expect(screen.getByRole("link", { name: "Open tibia" })).toHaveAttribute("href", "/games/g7");
    expect(nameField()).toHaveTextContent("Tibia");

    await userEvent.click(nameField());
    await userEvent.keyboard("Tibia 2{Enter}");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open tibia" })).not.toBeInTheDocument();
  });

  it("asks for a typed name when the known games fail to load", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/reference/games") {
        throw new Error("offline");
      }

      return [];
    });
    renderDialog();

    expect(await screen.findByRole("textbox", { name: "Name" })).toHaveValue("");
  });

  it("speaks Portuguese and sends the language with the choice", async () => {
    setLocale("pt-BR");
    renderDialog();
    await userEvent.click(nameField("Nome"));
    await userEvent.click(await screen.findByRole("option", { name: "Counter-Strike 2" }));

    expect(screen.getByText("Inclui categorias, serviços e sugestões de 4.933 itens.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Criar jogo" }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());

    expect(sent().reference.locale).toBe("pt-BR");
  });
});
