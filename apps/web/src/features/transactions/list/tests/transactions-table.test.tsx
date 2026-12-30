import type { AssetTransactionDto, ServiceTransactionDto, TransactionDto, TransactionPage } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransactionsTable } from "../components/transactions-table";
import { DEFAULT_TRANSACTION_SORT } from "../utils/transaction-sort";
import { TooltipProvider } from "@/components/ui/tooltip";
import { apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", () => ({ apiFetch: vi.fn() }));

const fetcher = vi.mocked(apiFetch);

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    search,
    children,
  }: {
    to: string;
    search?: Record<string, string | number>;
    children: React.ReactNode;
  }) => {
    const query = search
      ? `?${new URLSearchParams(Object.entries(search).map(([key, value]) => [key, String(value)]))}`
      : "";

    return <a href={`${to}${query}`}>{children}</a>;
  },
}));

const selection = {
  selected: [],
  allChecked: false,
  isSelected: () => false,
  toggle: vi.fn(),
  toggleAll: vi.fn(),
  clear: vi.fn(),
} satisfies React.ComponentProps<typeof TransactionsTable>["selection"];

const handlers = {
  selection,
  sort: DEFAULT_TRANSACTION_SORT,
  onSort: vi.fn(),
  onRetry: vi.fn(),
  onNew: vi.fn(),
  openIds: new Set<string>(),
  onToggle: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onClearFilters: vi.fn(),
  onPageChange: vi.fn(),
  onPageSizeChange: vi.fn(),
};

function transaction(overrides: Partial<AssetTransactionDto> = {}): AssetTransactionDto {
  return {
    id: "t1",
    recordKind: "ASSET",
    type: "SELL",
    gameId: "g",
    accountId: "a",
    assetId: "x",
    serverId: "w",
    customerId: null,
    quantity: 3000,
    total: "180.00",
    unitPrice: "0.06",
    occurredOn: "2026-11-30T00:00",
    description: null,
    costOfSale: "120.00",
    profit: "60.00",
    createdAt: "2026-12-01T10:00:00.000Z",
    asset: { id: "x", name: "Mithril Sword" },
    account: { id: "a", name: "Main" },
    server: { id: "w", name: "World 301" },
    customer: { id: "c", name: "Ana" },
    media: [],
    ...overrides,
  };
}

function service(overrides: Partial<ServiceTransactionDto> = {}): ServiceTransactionDto {
  return {
    id: "s1",
    recordKind: "SERVICE",
    gameId: "g",
    accountId: null,
    serverId: null,
    customerId: null,
    serviceId: "sv",
    serviceCategoryId: "st",
    serviceCategory: { id: "st", name: "Minigame", icon: "tag" },
    name: "Fight Caves run",
    status: "IN_PROGRESS",
    pricing: "FIXED",
    price: "80.00",
    billableMinutes: null,
    startedAt: "2026-11-30T22:00",
    completedAt: null,
    occurredOn: "2026-11-30T22:00",
    calculatedTotal: null,
    total: null,
    profit: null,
    description: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    account: null,
    server: null,
    customer: null,
    media: [],
    ...overrides,
  };
}

function page(items: TransactionDto[], total = items.length): TransactionPage {
  return { items, page: 1, pageSize: 25, total };
}

function renderTable(props: Partial<React.ComponentProps<typeof TransactionsTable>> = {}) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>
        <TransactionsTable
          data={page([])}
          loading={false}
          refreshing={false}
          failed={false}
          pageSize={25}
          hasFilters={false}
          hasGames
          {...handlers}
          {...props}
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe("TransactionsTable", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockResolvedValue([]);
  });

  it("makes the data columns sortable and marks the active one", async () => {
    const onSort = vi.fn();

    renderTable({ onSort });

    expect(screen.getByRole("columnheader", { name: "Date" })).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByRole("columnheader", { name: "Total" })).toHaveAttribute("aria-sort", "none");
    expect(screen.getByRole("columnheader", { name: "Unit price" })).toHaveAttribute("aria-sort", "none");

    await userEvent.click(within(screen.getByRole("columnheader", { name: "Unit price" })).getByRole("button"));

    expect(onSort).toHaveBeenCalledWith("unitPrice");

    await userEvent.click(within(screen.getByRole("columnheader", { name: "Total" })).getByRole("button"));

    expect(onSort).toHaveBeenCalledWith("total");
  });

  it("shows the no-transactions state with a New transaction action", () => {
    renderTable();

    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New transaction" })).toBeInTheDocument();
  });

  it("points to creating a game when there are none", () => {
    renderTable({ hasGames: false });

    expect(screen.getByRole("link", { name: "Create your first game" })).toHaveAttribute("href", "/games?new=1");
    expect(screen.queryByRole("button", { name: "New transaction" })).not.toBeInTheDocument();
  });

  it("shows the no-results state with Clear filters and keeps the table structure", async () => {
    renderTable({ hasFilters: true });

    expect(screen.getByText("No transactions match these filters")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(14);
    expect(screen.getByText("0 of 0")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(handlers.onClearFilters).toHaveBeenCalled();
  });

  it("shows an error state with Try again", async () => {
    renderTable({ data: undefined, failed: true });

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(handlers.onRetry).toHaveBeenCalled();
  });

  it("renders one skeleton row per page-size entry while loading, in a fixed layout", () => {
    const { container } = renderTable({ data: undefined, loading: true });

    expect(container.querySelectorAll("[data-slot=skeleton-row]")).toHaveLength(25);
    expect(screen.getByRole("table")).toHaveClass("table-fixed");
    expect(container.querySelectorAll("colgroup col")).toHaveLength(14);
    expect(screen.getByText("0 of 0")).toBeInTheDocument();
  });

  it("right-aligns tabular money cells and signs the profit", () => {
    renderTable({
      data: page([transaction(), transaction({ id: "t2", type: "BUY", profit: null, costOfSale: null })]),
    });

    const [, sale, buy] = screen.getAllByRole("row");
    const saleCells = within(sale as HTMLElement).getAllByRole("cell");
    const buyCells = within(buy as HTMLElement).getAllByRole("cell");

    for (const index of [9, 10, 11, 12]) {
      expect(saleCells[index]).toHaveClass("text-right");
      expect(saleCells[index]?.querySelector(".tabular")).not.toBeNull();
    }

    expect(saleCells[12]?.textContent?.replaceAll(" ", " ")).toBe("+$60.00");
    expect(buyCells[12]).toHaveTextContent("—");
    expect(saleCells[11]?.textContent?.replaceAll(" ", " ")).toBe("$180.00");
    expect(saleCells[9]).toHaveTextContent("3,000");
  });

  it("shows date, type, game, asset, account, and server on the row", async () => {
    fetcher.mockImplementation(async (path: string) =>
      path === "/api/games" ? [{ id: "g", name: "RuneScape", referenceId: null }] : [],
    );
    renderTable({ data: page([transaction()]) });

    const row = screen.getAllByRole("row")[1] as HTMLElement;

    expect(within(row).getByText("Sell")).toBeInTheDocument();
    expect(within(row).getByText("Sell").closest("[data-slot=badge]")?.querySelector("svg")).not.toBeNull();
    expect(await within(row).findByText("RuneScape")).toBeInTheDocument();
    expect(within(row).getByText("Mithril Sword")).toBeInTheDocument();
    expect(within(row).getByText("Main")).toBeInTheDocument();
    expect(within(row).getByText("World 301")).toBeInTheDocument();
    expect(within(row).getByText("11/30/2026 12:00 AM")).toBeInTheDocument();
  });

  it("shows a dash when account or server is missing", () => {
    renderTable({
      data: page([transaction({ serverId: null, server: null, asset: { id: "x", name: "Gold" } })]),
    });

    const cells = within(screen.getAllByRole("row")[1] as HTMLElement).getAllByRole("cell");

    expect(cells[6]).toHaveTextContent("Main");
    expect(cells[7]).toHaveTextContent("—");
  });

  it("shows a dash when account and server are missing", () => {
    renderTable({
      data: page([transaction({ accountId: null, serverId: null, account: null, server: null })]),
    });

    const cells = within(screen.getAllByRole("row")[1] as HTMLElement).getAllByRole("cell");

    expect(cells[6]).toHaveTextContent("—");
    expect(cells[7]).toHaveTextContent("—");
  });

  it("shows the range and paginates", async () => {
    renderTable({ data: { items: [transaction()], page: 2, pageSize: 25, total: 60 } });

    expect(screen.getByText("26–50 of 60")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous page" }));

    expect(handlers.onPageChange).toHaveBeenNthCalledWith(1, 3);
    expect(handlers.onPageChange).toHaveBeenNthCalledWith(2, 1);
  });

  it("disables paging at the edges", () => {
    renderTable({ data: { items: [transaction()], page: 1, pageSize: 25, total: 1 } });

    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("exposes an accessible photo count on rows with media", () => {
    renderTable({
      data: page([
        transaction({
          media: [
            {
              id: "m1",
              url: "/api/transactions/t1/media/m1",
              filename: "photo.jpg",
              mediaType: "image/jpeg",
              byteSize: null,
            },
            {
              id: "m2",
              url: "/api/transactions/t1/media/m2",
              filename: "photo.jpg",
              mediaType: "image/jpeg",
              byteSize: null,
            },
            {
              id: "m3",
              url: "/api/transactions/t1/media/m3",
              filename: "photo.jpg",
              mediaType: "image/jpeg",
              byteSize: null,
            },
          ],
        }),
        transaction({ id: "t2" }),
      ]),
    });

    expect(screen.getByRole("img", { name: "3 attachments" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "0 attachments" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "1 attachment" })).not.toBeInTheDocument();
  });

  it("edits and deletes from the inline buttons without toggling the row", async () => {
    const item = transaction();

    renderTable({ data: page([item]) });
    await userEvent.click(screen.getByRole("button", { name: "Edit Sell Mithril Sword" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete Sell Mithril Sword" }));

    expect(handlers.onEdit).toHaveBeenCalledWith(item);
    expect(handlers.onDelete).toHaveBeenCalledWith(item);
    expect(handlers.onToggle).not.toHaveBeenCalled();
  });

  it("selects rows and the whole page from the checkboxes without toggling the details", async () => {
    renderTable({ data: page([transaction()]) });
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Sell Mithril Sword" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all transactions on this page" }));

    expect(selection.toggle).toHaveBeenCalledWith("t1");
    expect(selection.toggleAll).toHaveBeenCalledTimes(1);
    expect(handlers.onToggle).not.toHaveBeenCalled();
  });

  it("marks the selected rows and shows the indeterminate header", () => {
    renderTable({
      data: page([transaction(), transaction({ id: "t2" })]),
      selection: { ...selection, selected: ["t1"], allChecked: "indeterminate", isSelected: (id) => id === "t1" },
    });

    expect(screen.getByRole("checkbox", { name: "Select all transactions on this page" })).toHaveAttribute(
      "aria-checked",
      "mixed",
    );
    expect(screen.getAllByRole("row")[1]).toHaveAttribute("data-state", "selected");
    expect(screen.getAllByRole("row")[2]).not.toHaveAttribute("data-state");
  });

  it("toggles the details from the row and the chevron", async () => {
    renderTable({ data: page([transaction()]) });
    await userEvent.click(screen.getByText("Mithril Sword"));

    expect(handlers.onToggle).toHaveBeenCalledWith("t1");

    handlers.onToggle.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "Show details of Sell Mithril Sword" }));

    expect(handlers.onToggle).toHaveBeenCalledTimes(1);
  });

  it("explains the profit of an expanded sale and shows its game, location, note, and photos", async () => {
    fetcher.mockResolvedValue([{ id: "g", name: "RuneScape", referenceId: null }]);
    renderTable({
      openIds: new Set(["t1"]),
      data: page([
        transaction({
          description: "Paid in gold",
          media: [
            {
              id: "m1",
              url: "/api/transactions/t1/media/m1",
              filename: "photo.jpg",
              mediaType: "image/jpeg",
              byteSize: null,
            },
          ],
        }),
      ]),
    });

    const details = document.getElementById("transaction-t1-details") as HTMLElement;
    const plain = (element: HTMLElement) => element.textContent?.replaceAll("\u00a0", " ");

    expect(screen.getByRole("button", { name: "Hide details of Sell Mithril Sword" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(plain(details)).toContain("Total$180.00");
    expect(plain(details)).toContain("Total cost$120.00");
    expect(plain(details)).not.toContain("average cost");
    expect(plain(details)).toContain("Profit+$60.00");
    expect(within(details).getByText("Paid in gold")).toBeInTheDocument();
    expect(within(details).getByText("Main")).toBeInTheDocument();
    expect(within(details).getByText("World 301")).toBeInTheDocument();
    expect(await within(details).findByText("RuneScape")).toBeInTheDocument();
    expect(within(details).getByRole("button", { name: "Preview photo.jpg" })).toBeInTheDocument();
  });

  it("shows the unit price and total paid for an expanded purchase", () => {
    renderTable({
      openIds: new Set(["t1"]),
      data: page([transaction({ type: "BUY", costOfSale: null, profit: null, account: null, server: null })]),
    });

    const details = document.getElementById("transaction-t1-details") as HTMLElement;

    expect(within(details).getByText("Unit").nextElementSibling).toHaveTextContent("3,000");
    expect(within(details).getByText("Unit price").nextElementSibling).not.toHaveTextContent("units");
    expect(within(details).getByText("Total paid")).toBeInTheDocument();
    expect(within(details).getByText("Account").nextElementSibling).toHaveTextContent("—");
    expect(within(details).getByText("Server").nextElementSibling).toHaveTextContent("—");
    expect(within(details).queryByRole("list", { name: "Attachments" })).not.toBeInTheDocument();
  });

  it("keeps the previous rows while refreshing", () => {
    renderTable({ data: page([transaction()]), refreshing: true });

    expect(screen.getByText("Mithril Sword")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("switches the transactions copy when Brasil is chosen", async () => {
    renderTable({ data: page([transaction()]) });

    expect(screen.getByRole("columnheader", { name: "Date" })).toBeInTheDocument();

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("columnheader", { name: "Data" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Nome" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Selecionar Venda Mithril Sword" })).toBeInTheDocument();
  });

  describe("service rows", () => {
    it("shows the service name without a status, a Service type and empty numeric cells until completion", () => {
      renderTable({ data: page([service()]) });

      const row = screen.getByRole("row", { name: /Fight Caves run/ });
      const cells = within(row).getAllByRole("cell");

      expect(within(row).getByText("Service")).toBeInTheDocument();
      expect(within(row).getByText("Fight Caves run")).toBeInTheDocument();
      expect(within(row).queryByText("In progress")).not.toBeInTheDocument();
      expect(cells.filter((cell) => cell.textContent === "—").length).toBeGreaterThanOrEqual(6);
      expect(within(row).queryByText("$80.00")).not.toBeInTheDocument();
    });

    it("titles a named service with its name and keeps the category beside it", () => {
      renderTable({ layout: "services", data: page([service({ name: "Barrows Gloves" })]) });

      const row = screen.getByRole("row", { name: /Barrows Gloves/ });

      expect(within(row).getByText("Barrows Gloves")).toBeInTheDocument();
      expect(within(row).getByText("Minigame")).toBeInTheDocument();
    });

    it("shows the recognized total and profit of a completed service", () => {
      renderTable({
        data: page([
          service({
            status: "COMPLETED",
            completedAt: "2026-12-01T01:00",
            occurredOn: "2026-12-01T01:00",
            total: "120.00",
            profit: "120.00",
            calculatedTotal: "120.00",
          }),
        ]),
      });

      const row = screen.getByRole("row", { name: /Fight Caves run/ });

      expect(within(row).queryByText("Completed")).not.toBeInTheDocument();
      expect(within(row).getByText("12/01/2026 1:00 AM")).toBeInTheDocument();
      expect(within(row).getByText("$120.00")).toBeInTheDocument();
      expect(within(row).getByText("+$120.00")).toBeInTheDocument();
    });

    it("labels the row actions and selection with the service name", async () => {
      const onEdit = vi.fn();
      const item = service();

      renderTable({ data: page([item]), onEdit });
      await userEvent.click(screen.getByRole("button", { name: "Edit service Fight Caves run" }));

      expect(screen.getByRole("checkbox", { name: "Select service Fight Caves run" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Delete service Fight Caves run" })).toBeInTheDocument();
      expect(onEdit).toHaveBeenCalledWith(item);
    });

    it("expands to the service details with pricing, times, related records, note and attachments", () => {
      renderTable({
        openIds: new Set(["s1"]),
        data: page([
          service({
            pricing: "HOURLY",
            price: "80.00",
            billableMinutes: 90,
            calculatedTotal: "120.00",
            description: "Night run",
            account: { id: "a", name: "Main" },
            media: [
              {
                id: "m1",
                url: "/api/transactions/s1/media/m1",
                filename: "log.txt",
                mediaType: "text/plain; charset=utf-8",
                byteSize: 2048,
              },
            ],
          }),
        ]),
      });

      const details = document.getElementById("transaction-s1-details") as HTMLElement;

      expect(within(details).getByText("$80.00/hour")).toBeInTheDocument();
      expect(within(details).getByText("1.5 h")).toBeInTheDocument();
      expect(within(details).getByText("Estimated total")).toBeInTheDocument();
      expect(within(details).getByText("$120.00")).toBeInTheDocument();
      expect(within(details).getByText("Night run")).toBeInTheDocument();
      expect(within(details).getByText("Main")).toBeInTheDocument();
      expect(within(details).getByText("log.txt")).toBeInTheDocument();
      expect(within(details).getByRole("link", { name: "Download log.txt" })).toHaveAttribute(
        "href",
        "/api/transactions/s1/media/m1?download=1",
      );
    });

    it("keeps assets and services in one list", () => {
      renderTable({ data: page([transaction(), service()]) });

      expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
      expect(screen.getByText("Mithril Sword")).toBeInTheDocument();
      expect(screen.getByText("Fight Caves run")).toBeInTheDocument();
    });
  });
});
