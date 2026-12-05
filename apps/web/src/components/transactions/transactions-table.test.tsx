import type { TransactionDto, TransactionPage } from "@naji/schemas";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TransactionsTable } from "./transactions-table";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

function transaction(overrides: Partial<TransactionDto> = {}): TransactionDto {
  return {
    id: "t1",
    type: "SELL",
    gameId: "g",
    accountId: "a",
    assetId: "x",
    worldId: "w",
    customerId: null,
    quantity: 3000,
    total: "180.00",
    unitPrice: "0.06",
    occurredOn: "2026-11-30",
    description: null,
    costOfSale: "120.00",
    profit: "60.00",
    createdAt: "2026-12-01T10:00:00.000Z",
    asset: { id: "x", name: "Magic Sword", isCurrency: false },
    account: { id: "a", name: "Main" },
    world: { id: "w", name: "Antica" },
    customer: { id: "c", name: "Ana" },
    ...overrides,
  };
}

function page(items: TransactionDto[], total = items.length): TransactionPage {
  return { items, page: 1, pageSize: 25, total };
}

const handlers = {
  onRetry: vi.fn(),
  onNew: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onClearFilters: vi.fn(),
  onPageChange: vi.fn(),
  onPageSizeChange: vi.fn(),
};

function renderTable(props: Partial<React.ComponentProps<typeof TransactionsTable>> = {}) {
  return render(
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
    />,
  );
}

describe("TransactionsTable", () => {
  it("shows the no-transactions state with a New transaction action", () => {
    renderTable();

    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New transaction" })).toBeInTheDocument();
  });

  it("points to creating a game when there are none", () => {
    renderTable({ hasGames: false });

    expect(screen.getByRole("link", { name: "Create your first game" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New transaction" })).not.toBeInTheDocument();
  });

  it("shows the no-results state with Clear filters and keeps the table structure", async () => {
    renderTable({ hasFilters: true });

    expect(screen.getByText("No transactions match these filters")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(9);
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
    expect(container.querySelectorAll("colgroup col")).toHaveLength(9);
    expect(screen.getByText("0 of 0")).toBeInTheDocument();
  });

  it("right-aligns tabular money cells and signs the profit", () => {
    renderTable({
      data: page([transaction(), transaction({ id: "t2", type: "BUY", profit: null, costOfSale: null })]),
    });

    const [, sale, buy] = screen.getAllByRole("row");
    const saleCells = within(sale as HTMLElement).getAllByRole("cell");
    const buyCells = within(buy as HTMLElement).getAllByRole("cell");

    for (const index of [4, 5, 6, 7]) {
      expect(saleCells[index]).toHaveClass("text-right");
      expect(saleCells[index]?.querySelector(".tabular")).not.toBeNull();
    }

    expect(saleCells[7]?.textContent?.replaceAll(" ", " ")).toBe("+R$ 60,00");
    expect(buyCells[7]).toHaveTextContent("—");
    expect(saleCells[6]?.textContent?.replaceAll(" ", " ")).toBe("R$ 180,00");
    expect(saleCells[4]).toHaveTextContent("3.000");
  });

  it("labels the type and shows account and world next to the asset", () => {
    renderTable({ data: page([transaction()]) });

    const row = screen.getAllByRole("row")[1] as HTMLElement;

    expect(within(row).getByText("Sell")).toBeInTheDocument();
    expect(within(row).getByText("Magic Sword")).toBeInTheDocument();
    expect(within(row).getByText("Main · Antica")).toBeInTheDocument();
    expect(within(row).getByText("30 Nov 2026")).toBeInTheDocument();
  });

  it("omits the world for a currency transaction", () => {
    renderTable({
      data: page([transaction({ worldId: null, world: null, asset: { id: "x", name: "Gold", isCurrency: true } })]),
    });

    expect(screen.getByText("Main")).toBeInTheDocument();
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

  it("opens the new, edit, and delete actions", async () => {
    const item = transaction();

    renderTable({ data: page([item]) });
    await userEvent.click(screen.getByRole("button", { name: "Edit transaction" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete transaction" }));

    expect(handlers.onEdit).toHaveBeenCalledWith(item);
    expect(handlers.onDelete).toHaveBeenCalledWith(item);
  });

  it("keeps the previous rows while refreshing", () => {
    renderTable({ data: page([transaction()]), refreshing: true });

    expect(screen.getByText("Magic Sword")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });
});
