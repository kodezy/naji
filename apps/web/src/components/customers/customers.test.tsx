import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CustomersPage } from "@/pages/customers";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, search, children }: { to: string; search?: Record<string, string>; children: React.ReactNode }) => (
    <a href={`${to}${search ? `?${new URLSearchParams(search)}` : ""}`}>{children}</a>
  ),
}));

vi.mock("@/hooks/use-filters", () => ({
  useFilters: () => ({ search: {}, setPeriod: vi.fn(), setQuery: vi.fn(), reset: vi.fn() }),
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
  phone: "+55 11 99999-0000",
  totalBought: "1234.50",
  totalSold: "2000.00",
  transactions: 7,
  realizedProfit: "415.25",
  lastTransactionOn: "2026-11-30",
};

const bruno = { ...ana, id: "cu2", name: "Bruno", phone: null, realizedProfit: "-20.00", lastTransactionOn: null };

const recent = {
  items: [
    {
      id: "t1",
      type: "SELL",
      gameId: "g",
      accountId: "a",
      assetId: "x",
      worldId: null,
      customerId: "cu1",
      quantity: 2,
      total: "180.00",
      unitPrice: "90.00",
      occurredOn: "2026-11-30",
      description: null,
      costOfSale: "120.00",
      profit: "60.00",
      createdAt: "2026-12-01T10:00:00.000Z",
      asset: { id: "x", name: "Magic Sword", isCurrency: false },
      account: { id: "a", name: "Main" },
      world: null,
      customer: { id: "cu1", name: "Ana Souza" },
    },
  ],
  page: 1,
  pageSize: 10,
  total: 1,
};

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CustomersPage />
    </QueryClientProvider>,
  );
}

function text(element: HTMLElement | undefined) {
  return element?.textContent?.replaceAll(" ", " ");
}

describe("Customers", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method) {
        return {};
      }

      if (path.startsWith("/api/transactions")) {
        return recent;
      }

      return path === "/api/customers/cu1" ? ana : path.startsWith("/api/customers") ? [ana, bruno] : [];
    });
  });

  it("lists the summary columns in money format", async () => {
    renderPage();

    const row = (await screen.findByRole("button", { name: /Ana Souza/ })).closest("tr") as HTMLElement;
    const cells = within(row).getAllByRole("cell");

    expect(text(cells[1])).toBe("R$ 1.234,50");
    expect(text(cells[2])).toBe("R$ 2.000,00");
    expect(cells[3]).toHaveTextContent("7");
    expect(text(cells[4])).toBe("+R$ 415,25");
    expect(cells[5]).toHaveTextContent("30 Nov 2026");
  });

  it("shows a loss with a sign and a dash when there is no transaction", async () => {
    renderPage();

    const row = (await screen.findByRole("button", { name: /Bruno/ })).closest("tr") as HTMLElement;
    const cells = within(row).getAllByRole("cell");

    expect(text(cells[4])).toBe("−R$ 20,00");
    expect(cells[5]).toHaveTextContent("—");
  });

  it("opens the detail panel with its metrics and recent transactions", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Ana Souza/ }));

    const panel = await screen.findByRole("dialog", { name: "Ana Souza" });

    expect(await within(panel).findByText("Magic Sword")).toBeInTheDocument();
    expect(within(panel).getByText("Recent transactions")).toBeInTheDocument();
    expect(text(within(panel).getByText("Bought").nextElementSibling as HTMLElement)).toBe("R$ 1.234,50");
    expect(within(panel).getByRole("link", { name: "View all" })).toHaveAttribute(
      "href",
      "/transactions?customerId=cu1",
    );
  });

  it("does not fetch transactions before a customer is opened", async () => {
    renderPage();

    await screen.findByRole("button", { name: /Ana Souza/ });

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
    await userEvent.type(screen.getByLabelText("Name"), "Carla");
    await userEvent.click(screen.getByRole("button", { name: "Create customer" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/customers");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Carla" });
  });

  it("edits a customer and requires the name too", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Ana Souza/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));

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

    await userEvent.click(await screen.findByRole("button", { name: /Ana Souza/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText(/is in use by transactions/)).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Ana Souza" })).toBeInTheDocument();
  });

  it("shows the empty state", async () => {
    fetcher.mockImplementation(async () => []);
    renderPage();

    expect(await screen.findByText("No customers yet")).toBeInTheDocument();
  });
});
