import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AssetsList } from "@/components/games/assets-list";
import { ServersTab } from "@/components/games/servers-tab";
import { ServicesList } from "@/components/games/services-list";
import { TooltipProvider } from "@/components/ui/tooltip";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const catalog: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "Tibia", referenceId: "r1" },
    { id: "g2", name: "Private server", referenceId: null },
  ],
  "/api/servers": [{ id: "w1", gameId: "g1", name: "Antica", referenceId: "s1" }],
  "/api/categories": [
    { id: "c1", gameId: "g1", name: "Currency", icon: "coins", referenceId: null },
    { id: "c2", gameId: "g1", name: "Gear", icon: "package", referenceId: "rc1" },
    { id: "c3", gameId: "g2", name: "Item", icon: "package", referenceId: null },
  ],
  "/api/assets": [{ id: "x1", gameId: "g1", categoryId: "c2", name: "Magic Wand", referenceId: null }],
  "/api/service-types": [{ id: "t1", gameId: "g1", name: "Quest", icon: "scroll-text", referenceId: null }],
  "/api/reference/games/r1/servers": [
    { id: "s1", name: "Antica" },
    { id: "s2", name: "Secura" },
  ],
  "/api/reference/games/r1/services": [
    {
      id: "rs1",
      names: { "en-US": "Bestiary", "pt-BR": "Bestiário" },
      category: { id: "rc2", name: "Hunt", icon: "swords" },
    },
  ],
  "/api/reference/games/r1/items?q=magic": [
    {
      id: "i1",
      names: { "en-US": "Magic Sword", "pt-BR": null },
      category: { id: "rc1", name: "Item", icon: "package" },
    },
  ],
};

function renderList(list: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>{list}</TooltipProvider>
    </QueryClientProvider>,
  );
}

const nameField = () => screen.findByRole("combobox", { name: "Name" });

async function pick(option: string, typed = "") {
  await userEvent.click(await nameField());

  if (typed) {
    await userEvent.type(screen.getByPlaceholderText("Search or type a name"), typed);
  }

  await userEvent.click(await screen.findByRole("option", { name: option }));
}

async function create(noun: string) {
  await userEvent.click(screen.getByRole("button", { name: `Create ${noun}` }));

  await waitFor(() => expect(fetcher.mock.calls.some(([, init]) => init?.method === "POST")).toBe(true));

  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST");

  return { path: post?.[0], body: JSON.parse(String(post?.[1]?.body)) };
}

describe("creating catalog entries in a linked game", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) =>
      init?.method ? { id: "new", gameId: "g1", name: "New", referenceId: null } : (catalog[path] ?? []),
    );
  });

  it("creates a suggested server", async () => {
    renderList(<ServersTab gameId="g1" creating onCreatingChange={vi.fn()} />);
    await pick("Secura");

    expect(await create("server")).toEqual({
      path: "/api/servers",
      body: { gameId: "g1", referenceId: "s2", locale: "en-US" },
    });
  });

  it("creates a suggested asset under its own category unless the person changes it", async () => {
    renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await nameField();

    expect(screen.getByRole("combobox", { name: "Category for the new asset" })).toHaveTextContent("Currency");

    await pick("Magic Sword", "magic");

    expect(screen.getByRole("combobox", { name: "Category for the new asset" })).toHaveTextContent("Gear");

    await userEvent.click(screen.getByRole("combobox", { name: "Category for the new asset" }));
    await userEvent.click(await screen.findByRole("option", { name: "Currency" }));

    expect(await create("asset")).toEqual({
      path: "/api/assets",
      body: { gameId: "g1", referenceId: "i1", locale: "en-US", categoryId: "c1" },
    });
  });

  it("creates a suggested service with the category the game lacks", async () => {
    renderList(<ServicesList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await pick("Bestiary");

    expect(screen.getByRole("combobox", { name: "Category for the new service" })).toHaveTextContent("Hunt");
    expect(await create("service")).toEqual({
      path: "/api/services",
      body: { gameId: "g1", referenceId: "rs1", locale: "en-US" },
    });
  });

  it("creates a typed name that no suggestion has", async () => {
    renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await pick("Create 'magic rope'", "magic rope");

    expect(await nameField()).toHaveTextContent("magic rope");
    expect(await create("asset")).toEqual({
      path: "/api/assets",
      body: { gameId: "g1", name: "magic rope", categoryId: "c1" },
    });
  });

  it("says when the chosen name already exists in the game", async () => {
    renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await pick("Magic Wand");

    expect(screen.getByRole("alert")).toHaveTextContent("An asset named Magic Wand already exists in this game.");
  });

  it("asks for a plain name in a game that is not linked", async () => {
    renderList(<ServersTab gameId="g2" creating onCreatingChange={vi.fn()} />);
    const dialog = await screen.findByRole("dialog", { name: "New server" });

    await userEvent.type(within(dialog).getByRole("textbox", { name: "Name" }), "Odin");

    expect(await create("server")).toEqual({ path: "/api/servers", body: { gameId: "g2", name: "Odin" } });
    expect(fetcher.mock.calls.some(([path]) => path.startsWith("/api/reference"))).toBe(false);
  });
});
