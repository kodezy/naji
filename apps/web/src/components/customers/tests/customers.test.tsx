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

let overview: unknown = { active: 5 };

function overviewCalls() {
  return fetcher.mock.calls
    .filter(([path]) => path.startsWith("/api/customers/overview?"))
    .map(([path]) => new URLSearchParams(path.split("?")[1]));
}

function mutations() {
  return fetcher.mock.calls.filter(
    ([path, init]) => path !== "/api/customers/deletion-impact" && init?.method && init.method !== "GET",
  );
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
    .map((row) => within(row).queryAllByRole("cell")[1]?.textContent?.split("(")[0]?.trim() ?? "");
}

function text(element: HTMLElement | undefined) {
  return element?.textContent?.replaceAll(" ", " ");
}

describe("Customers", () => {
  beforeEach(() => {
    fetcher.mockReset();
    overview = { active: 5 };
    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/customers/deletion-impact") {
        return { transactions: 12, games: 2 };
      }

      if (init?.method) {
        return { id: "cu1", name: "Ana", phone: null, communities: [] };
      }

      if (path.startsWith("/api/customers/overview?")) {
        return overview;
      }

      return path === "/api/customers/cu1" ? ana : path.startsWith("/api/customers") ? [ana, bruno] : [];
    });
  });

  it("counts the active customers of the chosen period", async () => {
    renderPage("/?q=an&from=2026-11-01&to=2026-11-30");

    const card = (label: string) => screen.getByText(label, { selector: "p" }).closest("[data-slot=card]");

    await waitFor(() => expect(card("Customers")).toHaveTextContent("5"));

    expect(Object.fromEntries(overviewCalls()[0] ?? [])).toEqual({ q: "an", from: "2026-11-01", to: "2026-11-30" });
  });

  it("averages the listed profit over the active customers", async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getByText("Profit/customer", { selector: "p" }).closest("[data-slot=card]")).toHaveTextContent(
        "+$79.05",
      ),
    );
  });

  it("shows zero active customers and no profit per customer", async () => {
    overview = { active: 0 };
    renderPage();

    await waitFor(() =>
      expect(screen.getByText("Customers", { selector: "p" }).closest("[data-slot=card]")).toHaveTextContent("0"),
    );

    expect(screen.getByText("Profit/customer", { selector: "p" }).closest("[data-slot=card]")).toHaveTextContent("—");
  });

  it("lists the summary columns in money format", async () => {
    renderPage();

    const row = await rowOf("Ana Souza");
    const cells = within(row).getAllByRole("cell");

    expect(text(cells[2])).toBe("$1,234.50");
    expect(text(cells[3])).toBe("$2,000.00");
    expect(cells[4]).toHaveTextContent("7");
    expect(text(cells[5])).toBe("+$415.25");
    expect(cells[6]).toHaveTextContent("11/30/2026 12:00 AM");
  });

  it("shows a loss with a sign and a dash when there is no transaction", async () => {
    renderPage();

    const cells = within(await rowOf("Bruno")).getAllByRole("cell");

    expect(text(cells[5])).toBe("−$20.00");
    expect(cells[6]).toHaveTextContent("—");
  });

  it("links the formatted phone to WhatsApp", async () => {
    renderPage();

    const row = within(await rowOf("Ana Souza"));
    const link = row.getByRole("link", { name: "Open (11) 99999-0000 in WhatsApp" });

    expect(link).toHaveTextContent("(11) 99999-0000");
    expect(link).toHaveAttribute("href", "https://wa.me/5511999990000");
    expect(link).toHaveAttribute("target", "_blank");

    expect(within(await rowOf("Bruno")).queryByRole("link")).not.toBeInTheDocument();
  });

  it("preserves the saved country code and zeros and only links E.164 values", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/customers/overview?")
        ? overview
        : [
            { ...ana, phone: "+442079460958" },
            { ...bruno, phone: "020 7946 0958" },
          ],
    );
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

    const profit = () => within(screen.getByRole("columnheader", { name: "Profit" })).getByRole("button");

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

  describe("selection", () => {
    const rowsSelected = () =>
      screen.getAllByRole("row").filter((row) => row.getAttribute("data-state") === "selected");

    it("shows a selection bar on top of the table and clears it", async () => {
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select Ana Souza" }));

      expect(screen.getByText("1 selected")).toBeInTheDocument();
      expect(rowsSelected()).toHaveLength(1);

      await userEvent.click(screen.getByRole("button", { name: "Clear selection" }));

      await waitFor(() => expect(screen.queryByText("1 selected")).not.toBeInTheDocument());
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

      expect(
        await within(dialog).findByText("12 transactions will stay in the history without a customer."),
      ).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(mutations()).toHaveLength(1));

      expect(mutations()[0]?.[0]).toBe("/api/customers/bulk-delete");
      expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ ids: ["cu1", "cu2"] });
      expect(await screen.findByText("2 customers deleted")).toBeInTheDocument();
      expect(screen.queryByText("2 selected")).not.toBeInTheDocument();
    });

    it("lets users adjust a selection that exceeds the bulk delete limit", async () => {
      const customers = Array.from({ length: 101 }, (_, index) => ({
        ...ana,
        id: String(index),
        name: `Customer ${index}`,
      }));

      fetcher.mockImplementation(async (path) => {
        if (path === "/api/customers/deletion-impact") return { transactions: 0, games: 0 };

        return path.startsWith("/api/customers/overview?") ? overview : customers;
      });
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select all customers" }));
      await userEvent.click(screen.getByRole("button", { name: "Delete customers" }));

      expect(await screen.findByText("Select up to 100 customers to delete at once.")).toBeInTheDocument();
      expect(screen.getByText("101 selected")).toBeInTheDocument();
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(fetcher.mock.calls.some(([path]) => path === "/api/customers/deletion-impact")).toBe(false);

      await userEvent.click(screen.getByRole("checkbox", { name: "Select Customer 0" }));
      await userEvent.click(screen.getByRole("button", { name: "Delete customers" }));

      const dialog = await screen.findByRole("alertdialog", { name: "Delete 100 customers?" });

      await waitFor(() => expect(within(dialog).getByRole("button", { name: "Delete" })).toBeEnabled());
    });

    it("keeps the selection when nothing is deleted", async () => {
      fetcher.mockImplementation(async (path) => {
        if (path === "/api/customers/deletion-impact") {
          return { transactions: 12, games: 2 };
        }

        if (path === "/api/customers/bulk-delete") {
          throw new ApiRequestError(404, { code: "NOT_FOUND", message: "Resource not found" });
        }

        return path.startsWith("/api/customers") ? [ana, bruno] : [];
      });
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select all customers" }));
      await userEvent.click(screen.getByRole("button", { name: "Delete customers" }));
      const dialog = await screen.findByRole("alertdialog");
      await within(dialog).findByText("12 transactions will stay in the history without a customer.");
      await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

      expect(
        await screen.findByText("Nothing was deleted: could not delete the customers. Try again."),
      ).toBeInTheDocument();
      expect(screen.getByText("2 selected")).toBeInTheDocument();
    });

    it("clears the selection when the sort changes", async () => {
      renderPage();

      await userEvent.click(await screen.findByRole("checkbox", { name: "Select Ana Souza" }));

      expect(screen.getByText("1 selected")).toBeInTheDocument();

      await userEvent.click(within(screen.getByRole("columnheader", { name: "Profit" })).getByRole("button"));

      await waitFor(() => expect(screen.queryByText("1 selected")).not.toBeInTheDocument());
    });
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

  it("keeps all transactions by default and previews the full history outside the selected period", async () => {
    renderPage("/?from=2026-11-01&to=2026-11-30");

    await userEvent.click(await screen.findByRole("button", { name: "Delete Ana Souza" }));
    const dialog = await screen.findByRole("alertdialog");

    expect(
      await within(dialog).findByText("12 transactions will stay in the history without a customer."),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Delete customer only" })).toBeChecked();

    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Customer deleted")).toBeInTheDocument();
    expect(mutations()).toEqual([["/api/customers/cu1", { method: "DELETE" }]]);
  });

  it("requires the customer name before deleting all transactions", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Ana Souza" }));
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(await within(dialog).findByRole("radio", { name: "Delete customer and transactions" }));

    expect(dialog).toHaveTextContent(
      "12 transactions and their attachments will be permanently deleted across 2 games",
    );
    expect(within(dialog).getByText("permanently").tagName).toBe("STRONG");
    const confirm = within(dialog).getByRole("button", { name: "Delete customer and transactions" });
    const name = within(dialog).getByLabelText("Type Ana Souza to confirm");

    expect(confirm).toBeDisabled();
    await userEvent.type(name, "ana souza");
    expect(confirm).toBeDisabled();
    await userEvent.clear(name);
    await userEvent.type(name, "Ana Souza");
    await userEvent.click(confirm);

    expect(await screen.findByText("Customer and transactions deleted")).toBeInTheDocument();
    expect(mutations()[0]?.[0]).toBe("/api/customers/cu1/delete-with-transactions");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Ana Souza", transactions: 12, games: 2 });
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

  it("orders the search and period above the summary and the table", async () => {
    renderPage();

    const search = await screen.findByRole("searchbox", { name: "Search customers" });
    const period = screen.getByRole("button", { name: "Period" });
    const summary = screen.getByText("Customers", { selector: "p" });
    const table = screen.getByRole("table");

    expect(search.compareDocumentPosition(period) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(period.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(summary.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
