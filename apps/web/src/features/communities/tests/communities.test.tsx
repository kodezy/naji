import { MAX_FILTER_IDS } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CommunitiesPage } from "@/features/communities/page";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@/components/layout/page-header", () => ({
  PageHeader: ({ title, action }: { title: string; action?: React.ReactNode }) => (
    <header>
      <h1>{title}</h1>
      {action}
    </header>
  ),
}));

const fetcher = vi.mocked(apiFetch);

const guild = {
  id: "m1",
  name: "Guild",
  icon: "headset",
  link: "https://discord.gg/abc",
  note: null,
  members: [
    { id: "cu1", name: "Ana" },
    { id: "cu2", name: "Bruno" },
  ],
  totalBought: "400.00",
  totalSold: "1234.50",
  transactions: 3,
  realizedProfit: "415.25",
  lastTransactionOn: "2026-11-30T00:00",
};

const forum = {
  ...guild,
  id: "m2",
  name: "Forum",
  icon: "globe",
  link: null,
  members: [],
  totalBought: "0.00",
  totalSold: "0.00",
  transactions: 0,
  realizedProfit: "0.00",
  lastTransactionOn: null,
};

const customers = ["Ana", "Bruno", "Carla"].map((name, index) => ({
  id: `cu${index + 1}`,
  name,
  phone: null,
  communities: [],
}));

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function body(index = 0) {
  return JSON.parse(String(mutations()[index]?.[1]?.body));
}

function renderPage(url = "/") {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: CommunitiesPage,
  });
  const customers = createRoute({
    getParentRoute: () => root,
    path: "/customers",
    validateSearch: filterSearchSchema,
    component: () => <p>Customers page</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([index, customers]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
      <Toaster />
    </QueryClientProvider>,
  );

  return router;
}

describe("Communities", () => {
  beforeEach(() => {
    setLocale("en-US");
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method) {
        return guild;
      }

      return String(path).startsWith("/api/customers") ? customers : [guild, forum];
    });
  });

  it("lists each community with its members, figures, and optional link", async () => {
    renderPage();

    const row = (await screen.findByText("Guild")).closest("tr") as HTMLElement;

    expect(within(row).queryByText("Discord")).not.toBeInTheDocument();
    expect(within(row).getByText("2")).toBeInTheDocument();
    expect(row).toHaveTextContent("$1,234.50");
    expect(row).toHaveTextContent("$415.25");
    expect(within(row).getByRole("link", { name: "Open Guild" })).toHaveAttribute("href", "https://discord.gg/abc");
    expect(within(row).getByRole("link", { name: "Open Guild" })).toHaveAttribute("rel", "noopener noreferrer");

    const other = (await screen.findByText("Forum")).closest("tr") as HTMLElement;

    expect(within(other).queryByRole("link", { name: /Open/ })).not.toBeInTheDocument();
    expect(other).toHaveTextContent("—");
  });

  describe("sorting", () => {
    const names = () => screen.getAllByText(/^(Alliance|Forum|Guild)$/).map((name) => name.textContent);
    const header = (name: string) => screen.getByRole("columnheader", { name });
    const sortBy = (name: string) => userEvent.click(within(header(name)).getByRole("button"));

    const alliance = {
      ...guild,
      id: "m3",
      name: "Alliance",
      members: [{ id: "cu3", name: "Carla" }],
      totalBought: "1000.00",
      totalSold: "900.00",
      transactions: 12,
      realizedProfit: "-100.00",
      lastTransactionOn: "2026-12-10T09:30",
    };

    beforeEach(() => {
      fetcher.mockResolvedValue([forum, guild, alliance]);
    });

    it("sorts by name by default and cycles a column through both directions back to the default", async () => {
      const router = renderPage();

      await screen.findByText("Guild");

      expect(names()).toEqual(["Alliance", "Forum", "Guild"]);
      expect(header("Community")).toHaveAttribute("aria-sort", "ascending");

      await sortBy("Realized profit");

      await waitFor(() => expect(names()).toEqual(["Guild", "Forum", "Alliance"]));
      expect(router.state.location.search).toMatchObject({ sort: "profit", order: "desc" });

      await sortBy("Realized profit");

      await waitFor(() => expect(names()).toEqual(["Alliance", "Forum", "Guild"]));
      expect(router.state.location.search).toMatchObject({ sort: "profit", order: "asc" });

      await sortBy("Realized profit");

      await waitFor(() => expect(router.state.location.search).not.toHaveProperty("sort"));
      expect(header("Community")).toHaveAttribute("aria-sort", "ascending");
    });

    it.each([
      ["members", ["Guild", "Alliance", "Forum"]],
      ["bought", ["Alliance", "Guild", "Forum"]],
      ["sold", ["Guild", "Alliance", "Forum"]],
      ["transactions", ["Alliance", "Guild", "Forum"]],
      ["lastTransaction", ["Alliance", "Guild", "Forum"]],
    ])("sorts by %s from the highest value", async (sort, expected) => {
      renderPage(`/?sort=${sort}`);

      await screen.findByText("Guild");

      expect(names()).toEqual(expected);
    });

    it("keeps communities without a transaction last in both directions", async () => {
      renderPage("/?sort=lastTransaction&order=asc");

      await screen.findByText("Guild");

      expect(names()).toEqual(["Guild", "Alliance", "Forum"]);
    });
  });

  it("expands a row to list its members as links to the customers page", async () => {
    const router = renderPage();

    await userEvent.click(await screen.findByText("Guild"));

    const members = await screen.findByRole("list", { name: "Members" });

    expect(
      within(members)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Ana", "Bruno"]);

    await userEvent.click(within(members).getByRole("link", { name: "Bruno" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/customers"));
    expect(router.state.location.search).toEqual({ q: "Bruno" });
  });

  it("explains that a community with no customers is filled from the customer", async () => {
    renderPage();

    await userEvent.click(await screen.findByText("Forum"));

    expect(await screen.findByText(/No customers in this community yet/)).toBeInTheDocument();
  });

  it("shows the empty state with a way to create the first community", async () => {
    fetcher.mockImplementation(async () => []);
    renderPage();

    expect(await screen.findByText("No communities yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New community" }).length).toBeGreaterThan(0);
  });

  it("offers to clear the filters when nothing matches", async () => {
    fetcher.mockImplementation(async () => []);
    renderPage("/?q=zzz");

    expect(await screen.findByText("No communities match these filters")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });

  it("creates a community with a brand icon and an optional link", async () => {
    renderPage();

    await userEvent.click((await screen.findAllByRole("button", { name: "New community" }))[0] as HTMLElement);
    await userEvent.type(screen.getByLabelText("Name"), "Traders");
    expect(screen.queryByRole("combobox", { name: "Network" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Icon" }));
    await userEvent.click(await screen.findByRole("button", { name: "Telegram" }));
    await userEvent.type(screen.getByLabelText("Link"), "https://t.me/traders");
    await userEvent.click(screen.getByRole("button", { name: "Create community" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/communities");
    expect(body()).toEqual({ name: "Traders", icon: "telegram", link: "https://t.me/traders" });
    expect(await screen.findByText("Community created")).toBeInTheDocument();
  });

  it("creates a community with a hand-picked generic icon", async () => {
    renderPage();

    await userEvent.click((await screen.findAllByRole("button", { name: "New community" }))[0] as HTMLElement);
    await userEvent.type(screen.getByLabelText("Name"), "Traders");
    await userEvent.click(screen.getByRole("button", { name: "Icon" }));
    await userEvent.click(await screen.findByRole("button", { name: "Crown" }));
    await userEvent.click(screen.getByRole("button", { name: "Create community" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(body()).toEqual({ name: "Traders", icon: "crown" });
  });

  it("requires a name and a link that starts with http or https", async () => {
    renderPage();

    await userEvent.click((await screen.findAllByRole("button", { name: "New community" }))[0] as HTMLElement);
    await userEvent.type(screen.getByLabelText("Link"), "discord.gg/abc");
    await userEvent.click(screen.getByRole("button", { name: "Create community" }));

    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText("Enter a link that starts with http:// or https://")).toBeInTheDocument();
    expect(mutations()).toHaveLength(0);
  });

  it("edits a community and clears its link", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Edit Guild" }));
    await userEvent.clear(await screen.findByLabelText("Link"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/communities/m1");
    expect(body()).toEqual({ name: "Guild", icon: "headset", link: null, note: null });
  });

  it("creates a community with the customers picked in the form", async () => {
    renderPage();

    await userEvent.click((await screen.findAllByRole("button", { name: "New community" }))[0] as HTMLElement);
    await userEvent.type(screen.getByLabelText("Name"), "Traders");
    await userEvent.click(screen.getByRole("combobox", { name: "Customers" }));
    await userEvent.click(await screen.findByRole("option", { name: "Ana" }));
    await userEvent.click(await screen.findByRole("option", { name: "Carla" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Create community" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(body()).toEqual({ name: "Traders", icon: "users-round", customerIds: ["cu1", "cu3"] });
  });

  it("points to the Customers page in a new tab when there are none to pick", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method) {
        return guild;
      }

      return String(path).startsWith("/api/customers") ? [] : [guild, forum];
    });
    renderPage();

    await userEvent.click((await screen.findAllByRole("button", { name: "New community" }))[0] as HTMLElement);

    const link = await screen.findByRole("link", { name: "Add one" });

    expect(link).toHaveAttribute("href", "/customers");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("sends the customers only when the members changed", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Edit Guild" }));
    await userEvent.click(await screen.findByRole("button", { name: "Remove Bruno" }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(body()).toEqual({
      name: "Guild",
      icon: "headset",
      link: "https://discord.gg/abc",
      note: null,
      customerIds: ["cu1"],
    });
  });

  it("adds a customer to a community that already has as many as a filter accepts", async () => {
    const members = Array.from({ length: MAX_FILTER_IDS }, (_, index) => ({
      id: `m${index}`,
      name: `Member ${index}`,
    }));

    fetcher.mockImplementation(async (path, init) => {
      if (init?.method) {
        return guild;
      }

      return String(path).startsWith("/api/customers")
        ? [...members, { id: "new", name: "Zed" }].map((customer) => ({ ...customer, phone: null, communities: [] }))
        : [{ ...guild, members }];
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Edit Guild" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Customers" }));
    await userEvent.click(await screen.findByRole("option", { name: "Zed" }));

    expect(screen.queryByText(`Select up to ${MAX_FILTER_IDS} options.`)).not.toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(body().customerIds).toEqual([...members.map(({ id }) => id), "new"]);
  });

  it("shows the duplicate name on the name field", async () => {
    fetcher.mockImplementation(async (_path, init) => {
      if (init?.method) {
        throw new ApiRequestError(409, {
          code: "DUPLICATE_NAME",
          message: "A community with this name already exists",
        });
      }

      return [guild];
    });
    renderPage();

    await userEvent.click((await screen.findAllByRole("button", { name: "New community" }))[0] as HTMLElement);
    await userEvent.type(screen.getByLabelText("Name"), "guild");
    await userEvent.click(screen.getByRole("button", { name: "Create community" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("tells how many customers lose the community before deleting it", async () => {
    fetcher.mockImplementation(async (_path, init) => (init?.method ? undefined : [guild, forum]));
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Guild" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Delete Guild?" });

    expect(dialog).toHaveTextContent("It will be removed from 2 customers. Their transactions stay.");

    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/communities/m1");
    expect(await screen.findByText("Community deleted")).toBeInTheDocument();
  });

  it("speaks Portuguese", async () => {
    setLocale("pt-BR");
    renderPage();

    expect(await screen.findByRole("columnheader", { name: "Comunidade" })).toBeInTheDocument();
    expect(await screen.findByText(/R\$\s1\.234,50/)).toBeInTheDocument();
  });
});
