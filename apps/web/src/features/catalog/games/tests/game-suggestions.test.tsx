import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { AssetsList } from "@/features/catalog/games/components/assets-list";
import { ServersTab } from "@/features/catalog/games/components/servers-tab";
import { ServicesList } from "@/features/catalog/games/components/services-list";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

function knownAsset(id: string, name: string) {
  return { id, name, category: { id: "rc1", name: "Item", icon: "package" } };
}

const catalog: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "RuneScape", referenceId: "r1" },
    { id: "g2", name: "Private server", referenceId: null },
  ],
  "/api/servers": [{ id: "w1", gameId: "g1", name: "World 301", referenceId: "s1" }],
  "/api/categories": [
    { id: "c1", gameId: "g1", name: "Currency", icon: "coins", referenceId: null },
    { id: "c2", gameId: "g1", name: "Gear", icon: "package", referenceId: "rc1" },
    { id: "c3", gameId: "g2", name: "Item", icon: "package", referenceId: null },
  ],
  "/api/assets": [{ id: "x1", gameId: "g1", categoryId: "c2", name: "Mithril Warhammer", referenceId: null }],
  "/api/service-categories": [{ id: "t1", gameId: "g1", name: "Quest", icon: "scroll-text", referenceId: null }],
  "/api/reference/games/r1/servers": [
    { id: "s1", name: "World 301" },
    { id: "s2", name: "World 330" },
  ],
  "/api/reference/games/r1/services": [
    {
      id: "rs1",
      name: "Slayer task",
      category: { id: "rc2", name: "Minigame", icon: "swords" },
    },
  ],
  "/api/reference/games/r1/assets?page=1": { items: [], nextPage: null },
  "/api/reference/games/r1/assets?q=mithril&page=1": {
    items: [knownAsset("i1", "Mithril Sword")],
    nextPage: null,
  },
};

function renderList(list: React.ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>{list}</TooltipProvider>
    </QueryClientProvider>,
  );

  return queryClient;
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
    await pick("World 330");

    expect(await create("server")).toEqual({
      path: "/api/servers",
      body: { gameId: "g1", referenceId: "s2" },
    });
  });

  it("creates a suggested asset under its own category unless the person changes it", async () => {
    renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await nameField();

    expect(screen.getByRole("combobox", { name: "Category for the new asset" })).toHaveTextContent("Currency");

    await pick("Mithril Sword", "mithril");

    expect(screen.getByRole("combobox", { name: "Category for the new asset" })).toHaveTextContent("Gear");

    await userEvent.click(screen.getByRole("combobox", { name: "Category for the new asset" }));
    await userEvent.click(await screen.findByRole("option", { name: "Currency" }));

    expect(await create("asset")).toEqual({
      path: "/api/assets",
      body: { gameId: "g1", referenceId: "i1", categoryId: "c1" },
    });
  });

  it("creates a suggested service with the category the game lacks", async () => {
    renderList(<ServicesList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await pick("Slayer task");

    expect(screen.getByRole("combobox", { name: "Category for the new service" })).toHaveTextContent("Minigame");
    expect(await create("service")).toEqual({
      path: "/api/services",
      body: { gameId: "g1", referenceId: "rs1" },
    });
  });

  it("creates a typed name that no suggestion has", async () => {
    renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await pick("Create 'mithril rope'", "mithril rope");

    expect(await nameField()).toHaveTextContent("mithril rope");
    expect(await create("asset")).toEqual({
      path: "/api/assets",
      body: { gameId: "g1", name: "mithril rope", categoryId: "c1" },
    });
  });

  it("says when a typed name already exists in the game", async () => {
    renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await screen.findByRole("button", { name: "Edit Mithril Warhammer", hidden: true });
    await pick("Create 'Mithril Warhammer'", "Mithril Warhammer");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "An asset named Mithril Warhammer already exists in this game.",
    );
  });

  it("asks for a plain name in a game that is not linked", async () => {
    renderList(<ServersTab gameId="g2" creating onCreatingChange={vi.fn()} />);
    const dialog = await screen.findByRole("dialog", { name: "New server" });

    await userEvent.type(within(dialog).getByRole("textbox", { name: "Name" }), "Odin");

    expect(await create("server")).toEqual({ path: "/api/servers", body: { gameId: "g2", name: "Odin" } });
    expect(fetcher.mock.calls.some(([path]) => path.startsWith("/api/reference"))).toBe(false);
  });
});

type Page = { items: ReturnType<typeof knownAsset>[]; nextPage: number | null };

describe("known asset names in the new asset dialog", () => {
  let nearEnd = false;
  const observed = new Set<() => void>();

  function reachEnd() {
    nearEnd = true;

    act(() => {
      for (const report of observed) {
        report();
      }
    });
  }

  beforeEach(() => {
    fetcher.mockReset();
    nearEnd = false;
    observed.clear();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        private readonly report: () => void;

        constructor(callback: IntersectionObserverCallback) {
          this.report = () => callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
        }

        observe = () => {
          observed.add(this.report);

          if (nearEnd) {
            queueMicrotask(this.report);
          }
        };

        disconnect = () => {
          observed.delete(this.report);
        };
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function answer(pages: Record<number, Page | Error | Promise<Page>>) {
    fetcher.mockImplementation(async (path) => {
      if (!path.startsWith("/api/reference/games/r1/assets")) {
        return catalog[path] ?? [];
      }

      const page = pages[Number(new URLSearchParams(path.split("?")[1]).get("page"))];

      if (page instanceof Error) {
        throw page;
      }

      return page;
    });
  }

  function requestedPages() {
    return fetcher.mock.calls.flatMap(([path]) => (path.includes("/assets?") ? [path.split("?")[1]] : []));
  }

  function optionNames() {
    return screen.queryAllByRole("option").map((option) => option.textContent);
  }

  async function openList() {
    renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await nameField();
    await waitFor(() => expect(requestedPages()).toEqual(["page=1"]));
    await userEvent.click(await nameField());
  }

  it("asks for the first page with the dialog and lists it before typing, without registered names", async () => {
    answer({ 1: { items: [knownAsset("i2", "Fire Axe"), knownAsset("i3", "mithril warhammer")], nextPage: null } });

    await openList();

    await waitFor(() => expect(optionNames()).toEqual(["Fire Axe"]));
  });

  it("says it is loading, never that nothing was found, until the first page arrives", async () => {
    let release: (page: Page) => void = () => {};
    answer({
      1: new Promise<Page>((resolve) => {
        release = resolve;
      }),
    });

    await openList();

    expect(screen.getByText("Loading names")).toBeInTheDocument();
    expect(screen.queryByText("No results")).not.toBeInTheDocument();

    release({ items: [knownAsset("i2", "Fire Axe")], nextPage: null });
    await screen.findByRole("option", { name: "Fire Axe" });
  });

  it("loads the next page when the end comes near, keeping the highlight", async () => {
    answer({
      1: { items: [knownAsset("i2", "Fire Axe")], nextPage: 2 },
      2: { items: [knownAsset("i4", "Ice Bow")], nextPage: null },
    });
    await openList();
    await screen.findByRole("option", { name: "Fire Axe" });

    reachEnd();
    await screen.findByRole("option", { name: "Ice Bow" });

    expect(optionNames()).toEqual(["Fire Axe", "Ice Bow"]);
    expect(screen.getByRole("option", { name: "Fire Axe" })).toHaveAttribute("aria-selected", "true");
    expect(requestedPages()).toEqual(["page=1", "page=2"]);
  });

  it("loads the next page by itself when registered names empty one", async () => {
    answer({
      1: { items: [knownAsset("i3", "Mithril Warhammer")], nextPage: 2 },
      2: { items: [knownAsset("i4", "Ice Bow")], nextPage: null },
    });
    await openList();
    await screen.findByText("Loading names");

    reachEnd();

    expect(await screen.findByRole("option", { name: "Ice Bow" })).toBeInTheDocument();
  });

  it("loads the next page after a refresh that was running when the end came into view", async () => {
    let release: (page: Page) => void = () => {};
    const first = { items: [knownAsset("i3", "Mithril Warhammer")], nextPage: 2 };
    const second = { items: [knownAsset("i4", "Ice Bow")], nextPage: null };
    answer({ 1: first, 2: second });
    const queryClient = renderList(<AssetsList gameId="g1" creating onCreatingChange={vi.fn()} />);
    await nameField();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    answer({
      1: new Promise<Page>((resolve) => {
        release = resolve;
      }),
      2: second,
    });
    act(() => void queryClient.invalidateQueries({ queryKey: ["reference"] }));
    nearEnd = true;
    await userEvent.click(await nameField());
    await screen.findByText("Loading names");
    release(first);

    expect(await screen.findByRole("option", { name: "Ice Bow" })).toBeInTheDocument();
  });

  it("reopens the list unfiltered, with the first name highlighted", async () => {
    answer({ 1: { items: [knownAsset("i2", "Fire Axe"), knownAsset("i4", "Ice Bow")], nextPage: null } });
    await openList();
    await screen.findByRole("option", { name: "Ice Bow" });
    await userEvent.keyboard("{ArrowDown}");

    await userEvent.keyboard("{Escape}");
    await userEvent.click(await nameField());

    expect(screen.getByPlaceholderText("Search or type a name")).toHaveValue("");
    expect(screen.getByRole("option", { name: "Fire Axe" })).toHaveAttribute("aria-selected", "true");
  });

  it("says how many results there are at least while pages remain", async () => {
    answer({ 1: { items: [knownAsset("i2", "Fire Axe")], nextPage: 2 } });
    await openList();
    await userEvent.type(screen.getByPlaceholderText("Search or type a name"), "fire");

    expect(await screen.findByText("More than 1 result")).toHaveClass("sr-only");
  });

  it("keeps Create and says suggestions are unavailable when the first page fails", async () => {
    answer({ 1: new Error("offline") });
    await openList();
    await userEvent.type(screen.getByPlaceholderText("Search or type a name"), "rope");

    expect(await screen.findByText("Suggestions unavailable")).toBeInTheDocument();
    expect(optionNames()).toEqual(["Create 'rope'"]);
  });

  it("keeps the loaded names and does not ask again on its own when a next page fails", async () => {
    answer({ 1: { items: [knownAsset("i2", "Fire Axe")], nextPage: 2 }, 2: new Error("offline") });
    await openList();
    await screen.findByRole("option", { name: "Fire Axe" });

    reachEnd();

    expect(await screen.findByText("Suggestions unavailable")).toBeInTheDocument();
    expect(optionNames()).toEqual(["Fire Axe"]);
    expect(requestedPages()).toEqual(["page=1", "page=2"]);
  });
});
