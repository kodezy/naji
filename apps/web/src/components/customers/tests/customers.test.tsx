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
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CustomersPage } from "@/pages/customers";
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

const ana = {
  id: "cu1",
  name: "Ana Souza",
  phone: "+5511999990000",
  communities: [],
  totalBought: "1234.50",
  totalSold: "2000.00",
  transactions: 7,
  realizedProfit: "415.25",
  lastTransactionOn: "2026-11-30T00:00",
};

const bruno = { ...ana, id: "cu2", name: "Bruno", phone: null, realizedProfit: "-20.00", lastTransactionOn: null };

const recent = {
  items: [
    {
      id: "t1",
      recordKind: "ASSET",
      type: "SELL",
      gameId: "g",
      accountId: "a",
      assetId: "x",
      serverId: null,
      customerId: "cu1",
      quantity: 2,
      total: "180.00",
      unitPrice: "90.00",
      occurredOn: "2026-11-30T00:00",
      description: null,
      costOfSale: "120.00",
      profit: "60.00",
      createdAt: "2026-12-01T10:00:00.000Z",
      asset: { id: "x", name: "Magic Sword" },
      account: { id: "a", name: "Main" },
      server: null,
      customer: { id: "cu1", name: "Ana Souza" },
      media: [],
    },
  ],
  page: 1,
  pageSize: 10,
  total: 1,
};

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function renderPage(url = "/") {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: CustomersPage,
  });
  const transactions = createRoute({
    getParentRoute: () => root,
    path: "/transactions",
    validateSearch: filterSearchSchema,
    component: () => <p>Transactions page</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([index, transactions]),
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

function rowOf(name: RegExp | string) {
  return screen.findByText(name).then((cell) => cell.closest("tr") as HTMLElement);
}

function names(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).queryAllByRole("cell")[2]?.textContent?.split("(")[0]?.trim() ?? "");
}

function text(element: HTMLElement | undefined) {
  return element?.textContent?.replaceAll(" ", " ");
}

describe("Customers", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method) {
        return { id: "cu1", name: "Ana", phone: null, communities: [] };
      }

      if (path === "/api/games") {
        return [{ id: "g", name: "Tibia" }];
      }

      if (path.startsWith("/api/transactions")) {
        return recent;
      }

      return path === "/api/customers/cu1" ? ana : path.startsWith("/api/customers") ? [ana, bruno] : [];
    });
  });

  it("lists the summary columns in money format", async () => {
    renderPage();

    const row = await rowOf("Ana Souza");
    const cells = within(row).getAllByRole("cell");

    expect(text(cells[3])).toBe("$1,234.50");
    expect(text(cells[4])).toBe("$2,000.00");
    expect(cells[5]).toHaveTextContent("7");
    expect(text(cells[6])).toBe("+$415.25");
    expect(cells[7]).toHaveTextContent("11/30/2026 12:00 AM");
  });

  it("shows a loss with a sign and a dash when there is no transaction", async () => {
    renderPage();

    const cells = within(await rowOf("Bruno")).getAllByRole("cell");

    expect(text(cells[6])).toBe("−$20.00");
    expect(cells[7]).toHaveTextContent("—");
  });

  it("links the formatted phone to WhatsApp without expanding the customer row", async () => {
    renderPage();

    const row = within(await rowOf("Ana Souza"));
    const link = row.getByRole("link", { name: "Open (11) 99999-0000 in WhatsApp" });

    expect(link).toHaveTextContent("(11) 99999-0000");
    expect(link).toHaveAttribute("href", "https://wa.me/5511999990000");
    expect(link).toHaveAttribute("target", "_blank");

    await userEvent.click(link);

    expect(row.getByRole("button", { name: "Show transactions of Ana Souza" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(within(await rowOf("Bruno")).queryByRole("link")).not.toBeInTheDocument();
  });

  it("preserves the saved country code and zeros and only links E.164 values", async () => {
    fetcher.mockResolvedValueOnce([
      { ...ana, phone: "+442079460958" },
      { ...bruno, phone: "020 7946 0958" },
    ]);
    renderPage();

    const international = within(await rowOf("Ana Souza")).getByRole("link", { name: /WhatsApp/ });
    const legacy = within(await rowOf("Bruno"));

    expect(international).toHaveAttribute("href", "https://wa.me/442079460958");
    expect(legacy.getByText("020 7946 0958")).toBeInTheDocument();
    expect(legacy.queryByRole("link")).not.toBeInTheDocument();
  });

  it("sorts by name by default and cycles a column through both directions back to the default", async () => {
    const router = renderPage();

    await rowOf("Ana Souza");

    expect(names()).toEqual(["Ana Souza", "Bruno"]);
    expect(screen.getByRole("columnheader", { name: "Customer" })).toHaveAttribute("aria-sort", "ascending");

    const profit = () => within(screen.getByRole("columnheader", { name: "Realized profit" })).getByRole("button");

    await userEvent.click(profit());

    await waitFor(() => expect(names()).toEqual(["Ana Souza", "Bruno"]));
    expect(router.state.location.search).toMatchObject({ sort: "profit", order: "desc" });

    await userEvent.click(profit());

    await waitFor(() => expect(names()).toEqual(["Bruno", "Ana Souza"]));
    expect(router.state.location.search).toMatchObject({ sort: "profit", order: "asc" });

    await userEvent.click(profit());

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty("sort"));
    expect(names()).toEqual(["Ana Souza", "Bruno"]);
  });

  it("keeps customers without a transaction last in both directions", async () => {
    const router = renderPage("/?sort=lastTransaction");

    await rowOf("Ana Souza");

    expect(names()).toEqual(["Ana Souza", "Bruno"]);

    await userEvent.click(within(screen.getByRole("columnheader", { name: "Last transaction" })).getByRole("button"));

    await waitFor(() => expect(router.state.location.search).toMatchObject({ order: "asc" }));
    expect(names()).toEqual(["Ana Souza", "Bruno"]);
  });

  it("lists a service in any status with its kind and status and links to its expanded row", async () => {
    const base = recent.items[0];

    fetcher.mockImplementation(async (path) => {
      if (path === "/api/games") {
        return [{ id: "g", name: "Tibia" }];
      }

      if (path.startsWith("/api/transactions")) {
        return {
          ...recent,
          items: [
            {
              ...base,
              id: "s1",
              recordKind: "SERVICE",
              serviceTypeId: "st",
              serviceType: { id: "st", name: "Hunt" },
              status: "IN_PROGRESS",
              pricing: "FIXED",
              price: "80.00",
              billableMinutes: null,
              startedAt: "2026-11-30T22:00",
              completedAt: null,
              calculatedTotal: null,
              total: null,
              profit: null,
              asset: undefined,
              type: undefined,
            },
          ],
        };
      }

      return path === "/api/customers/cu1" ? ana : path.startsWith("/api/customers") ? [ana, bruno] : [];
    });
    renderPage("/?from=2026-11-01&to=2026-11-30");

    await userEvent.click(await screen.findByRole("button", { name: "Show transactions of Ana Souza" }));

    const link = await screen.findByRole("link", { name: /Hunt/ });

    expect(within(link).getByText("Service")).toBeInTheDocument();
    expect(within(link).getByText("In progress")).toBeInTheDocument();
    expect(within(link).getByText("—")).toBeInTheDocument();
    expect(new URL(link.getAttribute("href") ?? "", "http://x").searchParams.get("expanded")).toBe("s1");
  });

  it("expands a row to show its metrics and recent transactions, collapsing on a second click", async () => {
    renderPage("/?from=2026-11-01&to=2026-11-30");

    await userEvent.click(await screen.findByRole("button", { name: "Show transactions of Ana Souza" }));

    expect(await screen.findByText("Magic Sword")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide transactions of Ana Souza" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    const history = screen.getByRole("link", { name: "View all" });
    const trade = await screen.findByRole("link", { name: /Magic Sword\s*Tibia/ });
    const params = (link: HTMLElement) =>
      Object.fromEntries(new URL(link.getAttribute("href") ?? "", "http://x").searchParams);

    expect(params(history)).toEqual({ customerId: "cu1", from: "2026-11-01", to: "2026-11-30" });
    expect(params(trade)).toEqual({
      customerId: "cu1",
      from: "2026-11-01",
      to: "2026-11-30",
      gameId: "g",
      expanded: "t1",
    });
    expect(within(screen.getByRole("link", { name: /Magic Sword/ })).getByText(/Buy|Sell/)).toHaveClass(
      /text-(profit|loss)/,
    );

    await userEvent.click(screen.getByRole("button", { name: "Hide transactions of Ana Souza" }));

    expect(screen.queryByText("Magic Sword")).not.toBeInTheDocument();
  });

  it("expands from anywhere on the row but not from the action buttons", async () => {
    renderPage();

    const row = await rowOf("Ana Souza");

    await userEvent.click(within(row).getAllByRole("cell")[6] as HTMLElement);

    expect(await screen.findByText("Magic Sword")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: "Edit Ana Souza" }));
    await screen.findByRole("dialog", { name: "Edit customer" });

    expect(screen.getByText("Magic Sword")).toBeInTheDocument();
  });

  describe("selection", () => {
    const rowsSelected = () =>
      screen.getAllByRole("row").filter((row) => row.getAttribute("data-state") === "selected");

    it("replaces the toolbar with a selection bar and clears it", async () => {
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select Ana Souza" }));

      expect(screen.getByText("1 selected")).toBeInTheDocument();
      expect(screen.queryByRole("searchbox", { name: "Search customers" })).not.toBeInTheDocument();
      expect(rowsSelected()).toHaveLength(1);
      expect(screen.queryByText("Magic Sword")).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Clear selection" }));

      expect(await screen.findByRole("searchbox", { name: "Search customers" })).toBeInTheDocument();
      expect(rowsSelected()).toHaveLength(0);
    });

    it("selects the whole page from the header and shows the tri-state", async () => {
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select Ana Souza" }));

      expect(screen.getByRole("checkbox", { name: "Select all customers" })).toHaveAttribute("aria-checked", "mixed");

      await userEvent.click(screen.getByRole("checkbox", { name: "Select all customers" }));

      expect(screen.getByText("2 selected")).toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: "Select all customers" })).toHaveAttribute("aria-checked", "true");
    });

    it("deletes the selected customers all at once and clears the selection", async () => {
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select all customers" }));
      await userEvent.click(screen.getByRole("button", { name: "Delete customers" }));

      const dialog = await screen.findByRole("alertdialog", { name: "Delete 2 customers?" });

      await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(mutations()).toHaveLength(1));

      expect(mutations()[0]?.[0]).toBe("/api/customers/bulk-delete");
      expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ ids: ["cu1", "cu2"] });
      expect(await screen.findByText("2 customers deleted")).toBeInTheDocument();
      expect(screen.queryByText("2 selected")).not.toBeInTheDocument();
    });

    it("names the customers with transactions and keeps the selection when nothing is deleted", async () => {
      fetcher.mockImplementation(async (path, init) => {
        if (init?.method === "POST") {
          throw new ApiRequestError(409, {
            code: "IN_USE",
            message: "In use",
            details: { customerIds: ["cu1"] },
          });
        }

        return path.startsWith("/api/customers") ? [ana, bruno] : [];
      });
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select all customers" }));
      await userEvent.click(screen.getByRole("button", { name: "Delete customers" }));
      await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));

      expect(await screen.findByText("Nothing was deleted: Ana Souza has transactions.")).toBeInTheDocument();
      expect(screen.getByText("2 selected")).toBeInTheDocument();
    });

    it("clears the selection when the sort changes", async () => {
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select Ana Souza" }));

      expect(screen.getByText("1 selected")).toBeInTheDocument();

      await userEvent.click(within(screen.getByRole("columnheader", { name: "Realized profit" })).getByRole("button"));

      await waitFor(() => expect(screen.queryByText("1 selected")).not.toBeInTheDocument());
    });
  });

  it("does not fetch transactions before a row is expanded", async () => {
    renderPage();

    await rowOf("Ana Souza");

    expect(fetcher.mock.calls.some(([path]) => path.startsWith("/api/transactions"))).toBe(false);
  });

  it("requires a name to create a customer", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "New customer" }));
    await userEvent.click(screen.getByRole("button", { name: "Create customer" }));

    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(mutations()).toHaveLength(0);
  });

  it("creates a customer with an optional phone", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "New customer" }));

    expect(screen.getByLabelText("Country")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Name"), "Carla");
    await userEvent.click(screen.getByRole("button", { name: "Create customer" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/customers");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Carla" });
    expect(await screen.findByText("Customer created")).toBeInTheDocument();
  });

  it("creates a customer with a Brazilian phone in E.164", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "New customer" }));
    await userEvent.type(screen.getByLabelText("Name"), "Carla");
    await userEvent.selectOptions(screen.getByLabelText("Country"), "BR");
    await userEvent.type(screen.getByLabelText("Phone"), "11999990000");
    await userEvent.click(screen.getByRole("button", { name: "Create customer" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Carla", phone: "+5511999990000" });
  });

  describe("communities", () => {
    const guild = { id: "m1", name: "Guild", icon: "headset", link: null, note: null };
    const forum = { id: "m2", name: "Forum", icon: "globe", link: null, note: null };

    function withCommunities(communities: unknown[]) {
      const base = fetcher.getMockImplementation();

      fetcher.mockImplementation(async (path, init) =>
        path === "/api/communities" ? communities : (base?.(path, init) ?? []),
      );
    }

    it("creates a customer linked to the chosen communities", async () => {
      withCommunities([guild, forum]);
      renderPage();

      await userEvent.click(await screen.findByRole("button", { name: "New customer" }));
      await userEvent.type(screen.getByLabelText("Name"), "Carla");
      await userEvent.click(await screen.findByRole("combobox", { name: "Communities" }));
      await userEvent.click(await screen.findByRole("option", { name: "Guild" }));
      await userEvent.keyboard("{Escape}");
      await userEvent.click(screen.getByRole("button", { name: "Create customer" }));

      await waitFor(() => expect(mutations()).toHaveLength(1));

      expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Carla", communityIds: ["m1"] });
    });

    it("starts from the customer's communities and sends the full set only when it changed", async () => {
      withCommunities([guild, forum]);

      const base = fetcher.getMockImplementation();

      fetcher.mockImplementation(async (path, init) =>
        path.startsWith("/api/customers?")
          ? [{ ...ana, communities: [{ id: "m1", name: "Guild", icon: "headset" }] }, bruno]
          : (base?.(path, init) ?? []),
      );
      renderPage();

      await userEvent.click(await screen.findByRole("button", { name: "Edit Ana Souza" }));
      await userEvent.click(await screen.findByRole("button", { name: "Remove Guild" }));
      await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

      await waitFor(() => expect(mutations()).toHaveLength(1));

      expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Ana Souza", communityIds: [] });
    });

    it("leaves the communities out of the update when they did not change", async () => {
      withCommunities([guild]);
      renderPage();

      await userEvent.click(await screen.findByRole("button", { name: "Edit Ana Souza" }));
      await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

      await waitFor(() => expect(mutations()).toHaveLength(1));

      expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Ana Souza" });
    });

    it("points to the Communities page when none exist", async () => {
      withCommunities([]);
      renderPage();

      await userEvent.click(await screen.findByRole("button", { name: "New customer" }));

      expect(await screen.findByText(/No communities yet/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Add one" })).toHaveAttribute("href", "/communities");
      expect(screen.getByRole("link", { name: "Add one" })).toHaveAttribute("target", "_blank");
    });

    it("lists a community created in another tab when the window regains focus", async () => {
      withCommunities([]);
      renderPage();

      await userEvent.click(await screen.findByRole("button", { name: "New customer" }));
      await screen.findByText(/No communities yet/);
      withCommunities([guild]);
      window.dispatchEvent(new Event("focus"));

      expect(await screen.findByRole("combobox", { name: "Communities" })).toBeInTheDocument();
      expect(screen.queryByText(/No communities yet/)).not.toBeInTheDocument();
    });

    it("shows the communities of each customer in the list, collapsing past three", async () => {
      const many = ["Guild", "Forum", "Clan", "Raid"].map((name, index) => ({ id: `m${index}`, name, icon: "globe" }));
      const base = fetcher.getMockImplementation();

      fetcher.mockImplementation(async (path, init) =>
        path.startsWith("/api/customers?") ? [{ ...ana, communities: many }, bruno] : (base?.(path, init) ?? []),
      );
      renderPage();

      const row = await rowOf("Ana Souza");

      expect(
        within(row)
          .getAllByRole("img")
          .map((icon) => icon.getAttribute("aria-label")),
      ).toEqual(["Guild", "Forum", "Clan"]);
      expect(within(row).getByText("+1")).toBeInTheDocument();
    });
  });

  it("edits a customer and requires the name too", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Edit Ana Souza" }));

    const name = await screen.findByLabelText("Name");

    expect(name).toHaveValue("Ana Souza");

    await userEvent.clear(name);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Enter a name")).toBeInTheDocument();

    await userEvent.type(name, "Ana S.");
    await userEvent.clear(screen.getByLabelText("Phone"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/customers/cu1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Ana S.", phone: null });
  });

  it("explains a delete blocked by transactions", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "DELETE") {
        throw new ApiRequestError(409, { code: "IN_USE", message: "In use" });
      }

      if (path.startsWith("/api/transactions")) {
        return recent;
      }

      return path === "/api/customers/cu1" ? ana : [ana, bruno];
    });

    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Ana Souza" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText(/Customer not deleted: .*is in use by transactions/)).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("links an invalid name to its message", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "New customer" }));
    await userEvent.click(screen.getByRole("button", { name: "Create customer" }));

    expect(await screen.findByLabelText("Name")).toHaveAccessibleDescription("Enter a name");
    expect(screen.getByLabelText("Name")).toBeInvalid();
  });

  it("groups the thousands of the transaction count", async () => {
    fetcher.mockImplementation(async (path) =>
      path === "/api/customers/cu1" ? ana : [{ ...ana, transactions: 1234 }],
    );
    renderPage();

    expect(within(await rowOf("Ana Souza")).getByText("1,234")).toBeInTheDocument();
  });

  it("shows the framed error with a retry when the list fails", async () => {
    fetcher.mockImplementation(async () => {
      throw new Error("offline");
    });
    renderPage();

    expect(await screen.findByText("Could not load customers")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("starts the toolbar with the search, before the period", async () => {
    renderPage();

    const search = await screen.findByRole("searchbox", { name: "Search customers" });
    const period = screen.getByRole("button", { name: "Period" });

    expect(search.compareDocumentPosition(period) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows the empty state", async () => {
    fetcher.mockImplementation(async () => []);
    renderPage();

    expect(await screen.findByText("No customers yet")).toBeInTheDocument();
  });

  it("switches the customers copy when Brasil is chosen", async () => {
    renderPage();

    await screen.findByRole("columnheader", { name: "Customer" });

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("columnheader", { name: "Cliente" })).toBeInTheDocument();
  });
});
