import type { AssetTransactionDto } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { TransactionForm } from "@/features/transactions/form/components/transaction-form";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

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

const fetcher = vi.mocked(apiFetch);

const catalog: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "RuneScape", referenceId: null },
    { id: "g2", name: "Ragnarok", referenceId: null },
  ],
  "/api/accounts": [
    { id: "a1", gameId: "g1", name: "Main" },
    { id: "a2", gameId: "g2", name: "Alt" },
  ],
  "/api/servers": [
    { id: "w1", gameId: "g1", name: "World 301", referenceId: null },
    { id: "w2", gameId: "g2", name: "Odin", referenceId: null },
  ],
  "/api/categories": [{ id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null }],
  "/api/assets": [
    { id: "x1", gameId: "g1", categoryId: "c1", name: "Mithril Sword", referenceId: null },
    { id: "gold", gameId: "g1", categoryId: "c1", name: "Gold", referenceId: null },
  ],
  "/api/customers": [{ id: "cu1", name: "Ana Souza", phone: null }],
};

const created: AssetTransactionDto = {
  id: "t1",
  recordKind: "ASSET",
  type: "BUY",
  gameId: "g1",
  accountId: "a1",
  assetId: "x1",
  serverId: "w1",
  customerId: null,
  quantity: 2,
  total: "100.00",
  unitPrice: "50.00",
  occurredOn: "2026-12-04T00:00",
  description: null,
  costOfSale: null,
  profit: null,
  createdAt: "2026-12-04T10:00:00.000Z",
  asset: { id: "x1", name: "Mithril Sword" },
  account: { id: "a1", name: "Main" },
  server: { id: "w1", name: "World 301" },
  customer: null,
  media: [],
};

const onDone = vi.fn();

function optionNames() {
  return screen.getAllByRole("option").map((option) => option.textContent);
}

function postCalls() {
  return fetcher.mock.calls.filter(([, init]) => init?.method === "POST");
}

function renderForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TransactionForm mode="create" initialGameId="g1" onDirtyChange={vi.fn()} onDone={onDone} {...props} />
      <Toaster />
    </QueryClientProvider>,
  );
}

async function pickAsset(name: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

async function fillAndSave() {
  await pickAsset("Mithril Sword");
  await userEvent.clear(screen.getByLabelText("Quantity"));
  await userEvent.type(screen.getByLabelText("Quantity"), "2");
  await userEvent.type(screen.getByLabelText("Total"), "100,00");
  await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
}

describe("TransactionForm", () => {
  beforeEach(() => {
    fetcher.mockReset();
    onDone.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST" || init?.method === "PATCH") {
        return created;
      }

      if (path.startsWith("/api/inventory/balance")) {
        return { quantity: 20, quantityAtDate: 12, cost: "1000.00", averageCost: "50.00", stocks: [] };
      }

      return catalog[path] ?? [];
    });
  });

  it("prefills the game, not the asset, account, or server", async () => {
    renderForm();

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Search or create an asset");
    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("No account");
    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("No server");
  });

  it("points to creating the first game when there are none", async () => {
    fetcher.mockImplementation(async () => []);
    renderForm({ initialGameId: "" });

    expect(await screen.findByRole("link", { name: "Create your first game" })).toHaveAttribute("href", "/games?new=1");
    expect(screen.queryByRole("combobox", { name: "Game" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create transaction" })).not.toBeInTheDocument();
  });

  it("starts empty without a suggestion", async () => {
    renderForm({ initialGameId: "" });

    expect(await screen.findByRole("combobox", { name: "Game" })).toHaveTextContent("Choose a game");
    expect(screen.getByRole("combobox", { name: "Account" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("No account");
  });

  it("lists labels in the logging order", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await pickAsset("Mithril Sword");

    const order = [
      screen.getByRole("radiogroup", { name: "Type" }),
      screen.getByRole("combobox", { name: "Game" }),
      screen.getByLabelText("Date"),
      screen.getByRole("combobox", { name: "Asset" }),
      screen.getByLabelText("Quantity"),
      screen.getByLabelText("Total"),
      screen.getByRole("combobox", { name: "Account" }),
      screen.getByRole("combobox", { name: "Server" }),
      screen.getByRole("combobox", { name: "Customer" }),
      screen.getByLabelText("Note"),
      screen.getByRole("group", { name: /Attachments/ }),
    ];

    for (let index = 1; index < order.length; index += 1) {
      const previous = order[index - 1];
      const current = order[index];

      if (!previous || !current) {
        throw new Error("missing field in order");
      }

      expect(previous.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    }
  });

  it("keeps Buy and Sell as words with direction icons", async () => {
    renderForm();

    expect(screen.getByRole("radio", { name: "Buy" })).toHaveTextContent("Buy");
    expect(screen.getByRole("radio", { name: "Sell" })).toHaveTextContent("Sell");
    expect(screen.getByRole("radio", { name: "Buy" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("radio", { name: "Sell" }).querySelector("svg")).not.toBeNull();
  });

  it("does not prefix labeled fields with icons", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    for (const name of ["Quantity", "Total", "Note"]) {
      expect(screen.getByLabelText(name).parentElement?.querySelector("svg")).toBeNull();
    }
  });

  it("says the total is too large before sending it", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.type(screen.getByLabelText("Total"), "100000000000000");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    expect(await screen.findByText("The amount is too large")).toBeInTheDocument();
  });

  it("marks empty required fields invalid after save and shows the message beside them", async () => {
    renderForm({ initialGameId: "" });
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    const alerts = await screen.findAllByRole("alert");

    expect(alerts.map((alert) => alert.textContent)).toEqual(
      expect.arrayContaining(["Choose a game", "Choose an asset", "Enter an amount above zero, like 1,234.56"]),
    );
    expect(screen.getByRole("combobox", { name: "Game" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Total")).toHaveAttribute("aria-invalid", "true");
  });

  it("masks total digits as grouped currency while typing", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.type(screen.getByLabelText("Total"), "123456");

    expect((screen.getByLabelText("Total") as HTMLInputElement).value.replaceAll("\u00a0", " ")).toBe("$1,234.56");
  });

  it("reads a pasted total as a whole amount, then masks typing again", async () => {
    renderForm();

    const total = await screen.findByLabelText("Total");

    await userEvent.click(total);
    await userEvent.paste("1234");
    expect(total).toHaveValue("$1,234.00");

    await userEvent.clear(total);
    await userEvent.type(total, "1234");
    expect(total).toHaveValue("$12.34");
  });

  it("re-renders a typed total when the locale changes and submits the same amount", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await pickAsset("Mithril Sword");

    act(() => {
      setLocale("pt-BR");
    });
    await userEvent.type(screen.getByLabelText("Total"), "20000");

    expect((screen.getByLabelText("Total") as HTMLInputElement).value.replaceAll("\u00a0", " ")).toBe("R$ 200,00");

    act(() => {
      setLocale("en-US");
    });

    expect((screen.getByLabelText("Total") as HTMLInputElement).value.replaceAll("\u00a0", " ")).toBe("$200.00");

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(postCalls()).toHaveLength(1));

    expect(JSON.parse(String(postCalls()[0]?.[1]?.body))).toMatchObject({ total: "200.00" });
  });

  it("does not show field errors on first paint", async () => {
    renderForm({ initialGameId: "" });
    await screen.findByRole("combobox", { name: "Game" });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Quantity")).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByLabelText("Quantity")).toHaveValue("1");
  });

  it("does not mark an emptied quantity invalid until save", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    const quantity = screen.getByLabelText("Quantity");

    await userEvent.clear(quantity);
    await userEvent.tab();

    expect(quantity).toHaveAttribute("aria-invalid", "false");
    expect(screen.queryByText("Enter a whole number above zero")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    expect(await screen.findByText("Enter a whole number above zero")).toBeInTheDocument();
    expect(quantity).toHaveAttribute("aria-invalid", "true");
  });

  it("does not mark an emptied total invalid until save", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    const total = screen.getByLabelText("Total");

    await userEvent.click(total);
    await userEvent.tab();

    expect(total).toHaveAttribute("aria-invalid", "false");
    expect(screen.queryByText("Enter an amount above zero, like 1,234.56")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    expect(await screen.findByText("Enter an amount above zero, like 1,234.56")).toBeInTheDocument();
    expect(total).toHaveAttribute("aria-invalid", "true");
  });

  it("stays quiet while typing and validates only after Create", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    const total = screen.getByLabelText("Total");
    const quantity = screen.getByLabelText("Quantity");

    await userEvent.type(total, "0");
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "0");
    await userEvent.tab();

    expect(total).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    expect(await screen.findByText("Enter an amount above zero, like 1,234.56")).toBeInTheDocument();
    expect(total).toHaveAttribute("aria-invalid", "true");
    expect(quantity).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a whole number above zero")).toHaveClass("text-xs");
  });

  it("clears an error as soon as the value becomes valid after a submit", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    const quantity = screen.getByLabelText("Quantity");

    await userEvent.clear(quantity);
    await userEvent.type(quantity, "0");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    expect(await screen.findByText("Enter a whole number above zero")).toBeInTheDocument();

    await userEvent.clear(quantity);
    await userEvent.type(quantity, "2");

    expect(quantity).toHaveAttribute("aria-invalid", "false");
    expect(screen.queryByText("Enter a whole number above zero")).not.toBeInTheDocument();
  });

  it("focuses the first empty required field on mount", async () => {
    renderForm({ initialGameId: "" });

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveFocus());
  });

  it("focuses the asset when the suggestion already filled the game", async () => {
    renderForm();

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Asset" })).toHaveFocus());
  });

  it("clears location and the asset when the game changes", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await pickAsset("Mithril Sword");

    await userEvent.click(screen.getByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "Ragnarok" }));

    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("No account");
    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("No server");
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Search or create an asset");
  });

  it("keeps the server for an asset in the Currency category", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await pickAsset("Gold");

    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("No server");
  });

  it("starts the quantity at 1 and selects it on focus", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    const quantity = screen.getByLabelText("Quantity") as HTMLInputElement;

    expect(quantity).toHaveValue("1");

    await userEvent.click(quantity);

    expect(quantity.selectionStart).toBe(0);
    expect(quantity.selectionEnd).toBe(1);
  });

  it("shows the date in the active locale and sends it as YYYY-MM-DD", async () => {
    renderForm({ mode: "edit", transaction: created, initialGameId: "g2" });

    await waitFor(() => {
      expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape");
      expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Mithril Sword");
    });
    expect(screen.getByRole("button", { name: "Date" })).toHaveTextContent("12/04/2026");

    await userEvent.click(screen.getByRole("button", { name: "Date" }));
    await userEvent.click(await screen.findByRole("button", { name: /December 9th, 2026/ }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const patch = fetcher.mock.calls.find(([, init]) => init?.method === "PATCH");

    expect(JSON.parse(String(patch?.[1]?.body)).occurredOn).toBe("2026-12-09T00:00");
  });

  it("shows total stock in the asset list, including zero for assets with no stock", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/inventory?gameId=g1") {
        return [
          {
            assetId: "x1",
            name: "Mithril Sword",
            category: "Item",
            categoryIcon: "package",
            gameId: "g1",
            game: "RuneScape",
            quantity: 1200,
            cost: "1200.00",
            averageCost: "1.00",
            idleDays: 0,
            stocks: [],
          },
        ];
      }

      return catalog[path] ?? [];
    });

    renderForm();
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));

    await screen.findByText("1,200");
    const sword = screen.getByRole("option", { name: "Mithril Sword" });
    const gold = screen.getByRole("option", { name: "Gold" });
    expect(sword).toHaveTextContent("1,200");
    expect(sword).toHaveAttribute("aria-description", "1,200 in stock");
    expect(gold).toHaveTextContent("0");
    expect(sword).not.toHaveTextContent("in stock");
  });

  it("warns above the dated balance and still saves the sale", async () => {
    const user = userEvent.setup();
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await user.click(screen.getByRole("radio", { name: "Sell" }));
    await pickAsset("Mithril Sword");

    expect(await screen.findByText("12 available")).toBeInTheDocument();
    const quantity = screen.getByLabelText("Quantity");
    await user.clear(quantity);
    await user.type(quantity, "15");

    expect(screen.getByRole("status")).toHaveTextContent("3 at zero cost");
    expect(screen.queryByRole("button", { name: /view stock/i })).not.toBeInTheDocument();

    await user.clear(quantity);
    await user.type(quantity, "12");
    expect(screen.getByRole("status")).toHaveTextContent("12 available");

    await user.clear(quantity);
    await user.type(quantity, "15");
    await user.type(screen.getByLabelText("Total"), "100");
    await user.click(screen.getByRole("button", { name: "Create transaction" }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(JSON.parse(String(postCalls()[0]?.[1]?.body))).toMatchObject({ type: "SELL", quantity: 15 });
  });

  it("does not count a saved sale against its own balance", async () => {
    let sold = false;

    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        sold = true;

        return created;
      }

      if (path.startsWith("/api/inventory/balance")) {
        const quantity = sold ? 0 : 12;

        return { quantity, quantityAtDate: quantity, cost: "0.00", averageCost: null, stocks: [] };
      }

      return catalog[path] ?? [];
    });

    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("radio", { name: "Sell" }));
    await pickAsset("Mithril Sword");
    await screen.findByText("12 available");
    await user.clear(screen.getByLabelText("Quantity"));
    await user.type(screen.getByLabelText("Quantity"), "12");
    await user.type(screen.getByLabelText("Total"), "100");
    await user.click(screen.getByRole("button", { name: "Create transaction" }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(screen.getByText("12 available")).toBeInTheDocument();
  });

  it("keeps the stock status visible while loading the selected sale location", async () => {
    const mainBalance = Promise.withResolvers<unknown>();
    fetcher.mockImplementation(async (path) => {
      if (path.startsWith("/api/inventory/balance")) {
        if (path.includes("accountId=a1")) {
          return mainBalance.promise;
        }

        return { quantity: 3, quantityAtDate: 3, cost: "30.00", averageCost: "10.00", stocks: [] };
      }

      return catalog[path] ?? [];
    });

    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("radio", { name: "Sell" }));
    await pickAsset("Mithril Sword");
    const status = await screen.findByText("3 available");

    await user.click(screen.getByRole("combobox", { name: "Account" }));
    await user.click(await screen.findByRole("option", { name: "Main" }));

    expect(await screen.findByText("Checking stock…")).toBe(status);
    expect(screen.getByRole("status")).toBe(status);
    expect(screen.queryByText("3 available")).not.toBeInTheDocument();

    mainBalance.resolve({ quantity: 12, quantityAtDate: 12, cost: "120.00", averageCost: "10.00", stocks: [] });
    expect(await screen.findByText("12 available")).toBe(status);
  });

  it.each([
    { choice: "the default location", chosen: false, account: "Main", server: "World 301", balance: "1 available" },
    {
      choice: "a manual location",
      chosen: true,
      account: "No account",
      server: "No server",
      balance: "1 at zero cost",
    },
  ])("uses the correct stock when selling from $choice", async ({ chosen, account, server, balance }) => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        return created;
      }

      if (path.startsWith("/api/inventory/balance")) {
        const stocks = path.includes("assetId=x1")
          ? [
              {
                accountId: "a1",
                account: "Main",
                serverId: "w1",
                server: "World 301",
                quantity: 1,
                cost: "1.23",
                averageCost: "1.23",
              },
            ]
          : [];

        if (path.includes("accountId=a1") && path.includes("assetId=x1")) {
          return { quantity: 1, quantityAtDate: 1, cost: "1.23", averageCost: "1.23", stocks };
        }

        return { quantity: 0, quantityAtDate: 0, cost: "0.00", averageCost: null, stocks };
      }

      return catalog[path] ?? [];
    });

    renderForm({ initialGameId: "" });
    await screen.findByRole("combobox", { name: "Game" });
    await userEvent.click(screen.getByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "RuneScape" }));
    await userEvent.click(screen.getByRole("radio", { name: "Sell" }));
    const accountField = screen.getByRole("combobox", { name: "Account" });

    if (chosen) {
      await userEvent.click(accountField);
      await userEvent.click(await screen.findByRole("option", { name: "Main" }));
      await userEvent.click(accountField);
      await userEvent.click(await screen.findByRole("option", { name: "No account" }));
    }

    await pickAsset("Mithril Sword");

    expect(await screen.findByText(balance)).toBeInTheDocument();
    expect(accountField).toHaveTextContent(account);
    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent(server);
  });

  it("lists other stock locations by quantity and updates the warning after each selection", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path.startsWith("/api/inventory/balance")) {
        const params = new URLSearchParams(path.split("?")[1]);
        const stocks = [
          {
            accountId: null,
            account: null,
            serverId: "w1",
            server: "World 301",
            quantity: 2,
            cost: "2.00",
            averageCost: "1.00",
          },
          {
            accountId: "a1",
            account: "Main",
            serverId: "w1",
            server: "World 301",
            quantity: 5,
            cost: "5.00",
            averageCost: "1.00",
          },
          {
            accountId: "a1",
            account: "Main",
            serverId: null,
            server: null,
            quantity: 1,
            cost: "1.00",
            averageCost: "1.00",
          },
        ];
        const quantity =
          stocks.find(
            ({ accountId, serverId }) => accountId === params.get("accountId") && serverId === params.get("serverId"),
          )?.quantity ?? 0;

        return { quantity, quantityAtDate: quantity, cost: "0.00", averageCost: null, stocks };
      }

      return catalog[path] ?? [];
    });

    const user = userEvent.setup();
    renderForm();
    await user.click(await screen.findByRole("radio", { name: "Sell" }));
    await pickAsset("Mithril Sword");
    const quantity = screen.getByLabelText("Quantity");
    await user.clear(quantity);
    await user.type(quantity, "5");

    expect(await screen.findByText("5 at zero cost")).toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "View stock in 3 locations" });
    await user.click(trigger);

    const picker = within(await screen.findByRole("dialog", { name: "Stock by location" }));
    expect(picker.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Main · World 3015 available",
      "No account · World 3012 available",
      "Main · No server1 available",
    ]);
    expect(picker.queryByText(/zero cost/i)).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("button", { name: /^No account · World 301\s*2 available$/ }));

    const account = screen.getByRole("combobox", { name: "Account" });
    const server = screen.getByRole("combobox", { name: "Server" });
    expect(await screen.findByText("3 at zero cost")).toBeInTheDocument();
    expect(account).toHaveTextContent("No account");
    expect(account).toHaveFocus();
    expect(server).toHaveTextContent("World 301");

    await user.click(screen.getByRole("button", { name: "View stock in 2 locations" }));
    const reopenedPicker = within(await screen.findByRole("dialog", { name: "Stock by location" }));
    expect(
      reopenedPicker.queryByRole("button", { name: /^No account · World 301\s*2 available$/ }),
    ).not.toBeInTheDocument();
    await user.click(reopenedPicker.getByRole("button", { name: /^Main · World 301\s*5 available$/ }));

    expect(await screen.findByText("5 available")).toBeInTheDocument();
    expect(account).toHaveTextContent("Main");
    expect(server).toHaveTextContent("World 301");
    expect(screen.queryByRole("button", { name: /view stock/i })).not.toBeInTheDocument();
  });

  it("offers to create an asset on a buy and asks for its category", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(await screen.findByRole("option", { name: /Create .Fire Axe./ }));

    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("New: Fire Axe");
    expect(screen.getByRole("combobox", { name: "Category" })).toBeInTheDocument();
  });

  it("clears a pending new asset and its category when switching games", async () => {
    renderForm();

    await userEvent.click(await screen.findByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(await screen.findByRole("option", { name: "Create 'Fire Axe'" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Item" }));
    const game = screen.getByRole("combobox", { name: "Game" });
    await userEvent.click(game);
    await userEvent.click(await screen.findByRole("option", { name: "Ragnarok" }));

    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Search or create an asset");
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument();
  });

  it("offers the registered asset in place of creating a known equivalent", async () => {
    renderForm();

    await userEvent.click(await screen.findByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "mITHRIL sWORD");

    expect(screen.queryByRole("option", { name: /Create/ })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("option", { name: "Mithril Sword" }));
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Mithril Sword");
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument();
  });

  it("keeps form values after an inline duplicate and refreshes the registered assets for a retry", async () => {
    let hasWinner = false;
    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/assets" && hasWinner) {
        return [{ id: "new", gameId: "g1", categoryId: "c1", name: "FIRE AXE", referenceId: null }];
      }

      if (init?.method === "POST") {
        if (!hasWinner) {
          hasWinner = true;
          throw new ApiRequestError(409, {
            code: "DUPLICATE_NAME",
            message: "A record with this name already exists",
            details: { field: "assetId" },
          });
        }

        return created;
      }

      return catalog[path] ?? [];
    });
    renderForm();

    await userEvent.click(await screen.findByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(await screen.findByRole("option", { name: "Create 'Fire Axe'" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Item" }));
    await userEvent.type(screen.getByLabelText("Total"), "1200");
    await userEvent.type(screen.getByLabelText("Note"), "Keep this note");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    expect(await screen.findByText("A record with this name already exists.")).toBeInTheDocument();
    const asset = screen.getByRole("combobox", { name: "Asset" });
    expect(asset).toHaveAccessibleDescription("A record with this name already exists.");
    expect(asset).toHaveTextContent("New: Fire Axe");
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Item");
    expect(screen.getByLabelText("Note")).toHaveValue("Keep this note");

    await pickAsset("FIRE AXE");
    expect(asset).toHaveAttribute("aria-invalid", "false");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const [, retry] = postCalls()[1] ?? [];
    expect(JSON.parse(String(retry?.body))).toMatchObject({
      assetId: "new",
      description: "Keep this note",
      total: "12.00",
    });
  });

  it("keeps a replacement asset valid when the previous inline request returns a duplicate", async () => {
    const response = Promise.withResolvers<unknown>();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        return postCalls().length === 1 ? response.promise : created;
      }

      return catalog[path] ?? [];
    });
    renderForm();

    await userEvent.click(await screen.findByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(await screen.findByRole("option", { name: "Create 'Fire Axe'" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Item" }));
    await userEvent.type(screen.getByLabelText("Total"), "1200");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(postCalls()).toHaveLength(1));
    await pickAsset("Mithril Sword");

    response.reject(
      new ApiRequestError(409, {
        code: "DUPLICATE_NAME",
        message: "A record with this name already exists",
        details: { field: "assetId" },
      }),
    );

    const save = await screen.findByRole("button", { name: "Create transaction" });
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveAttribute("aria-invalid", "false");
    await userEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  });

  it("creates an asset on a sale with a zero-stock warning", async () => {
    renderForm();

    await userEvent.click(await screen.findByRole("radio", { name: "Sell" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(await screen.findByRole("option", { name: "Create 'Fire Axe'" }));

    expect(screen.getByRole("status")).toHaveTextContent("1 at zero cost");

    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Item" }));

    await userEvent.click(screen.getByRole("radio", { name: "Buy" }));
    expect(screen.queryByText(/at zero cost/)).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Fire Axe");
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Item");

    await userEvent.click(screen.getByRole("radio", { name: "Sell" }));
    await userEvent.type(screen.getByLabelText("Total"), "10000");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());

    const [, init] = postCalls()[0] ?? [];
    const payload = JSON.parse(String(init?.body));

    expect(payload).toMatchObject({ type: "SELL", newAsset: { name: "Fire Axe", categoryId: "c1" }, total: "100.00" });
    expect(payload).not.toHaveProperty("assetId");
  });

  it("keeps the existing asset after replacing a new asset and switching trade type", async () => {
    renderForm();

    await userEvent.click(await screen.findByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(await screen.findByRole("option", { name: "Create 'Fire Axe'" }));

    await userEvent.click(screen.getByRole("radio", { name: "Sell" }));
    await pickAsset("Mithril Sword");
    await userEvent.click(screen.getByRole("radio", { name: "Buy" }));

    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Mithril Sword");
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument();
  });

  it("lists only registered records in a known game and creates an asset by name", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        return created;
      }

      return path === "/api/games" ? [{ id: "g1", name: "RuneScape", referenceId: "r1" }] : (catalog[path] ?? []);
    });
    renderForm();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
    await userEvent.click(screen.getByRole("combobox", { name: "Server" }));

    expect(optionNames()).toEqual(["No server", "World 301"]);

    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));

    expect(optionNames()).toEqual(["Mithril Sword0", "Gold0"]);

    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(screen.getByRole("option", { name: "Create 'Fire Axe'" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Item" }));
    await userEvent.type(screen.getByLabelText("Total"), "100,00");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    expect(JSON.parse(String(postCalls()[0]?.[1]?.body)).newAsset).toEqual({ name: "Fire Axe", categoryId: "c1" });
    expect(fetcher.mock.calls.some(([path]) => path.startsWith("/api/reference"))).toBe(false);
  });

  it("says a game has no assets until a name is typed", async () => {
    fetcher.mockImplementation(async (path) => (path === "/api/assets" ? [] : (catalog[path] ?? [])));
    renderForm();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));

    expect(screen.getByText("No assets yet. Type a name to create one.")).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Rope");

    expect(screen.queryByText(/No assets yet/)).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Create 'Rope'" })).toBeInTheDocument();
  });

  it("keeps the created asset when an upload has to be retried", async () => {
    const saved = { ...created, assetId: "x9", asset: { id: "x9", name: "Fire Axe" } };

    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/transactions/t1/media") {
        throw new Error("storage unavailable");
      }

      return init?.method === "POST" || init?.method === "PATCH" ? saved : (catalog[path] ?? []);
    });
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await userEvent.upload(screen.getByLabelText("Choose files"), textFile("notes.txt"));
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");
    await userEvent.click(screen.getByRole("option", { name: "Create 'Fire Axe'" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
    await userEvent.click(await screen.findByRole("option", { name: "Item" }));
    await userEvent.type(screen.getByLabelText("Total"), "100,00");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await screen.findByText("Upload failed. It will retry on save.");

    await userEvent.type(screen.getByLabelText("Note"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(fetcher.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(true));

    const patch = fetcher.mock.calls.find(([, init]) => init?.method === "PATCH");

    expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ assetId: "x9", serverId: "w1", description: "x" });
  });

  it("shows validation errors and sends nothing", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    expect(await screen.findByText("Enter an amount above zero, like 1,234.56")).toBeInTheDocument();
    expect(screen.getByText("Choose an asset")).toBeInTheDocument();
    expect(screen.queryByText("Enter a whole number above zero")).not.toBeInTheDocument();
    expect(postCalls()).toHaveLength(0);
  });

  it("sends the parsed values and closes on success", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await fillAndSave();

    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const [, init] = postCalls()[0] ?? [];

    expect(JSON.parse(String(init?.body))).toMatchObject({
      type: "BUY",
      gameId: "g1",
      assetId: "x1",
      quantity: 2,
      total: "100.00",
    });
    expect(JSON.parse(String(init?.body))).not.toHaveProperty("accountId");
    expect(JSON.parse(String(init?.body))).not.toHaveProperty("serverId");
  });

  it("omits accountId when no account is chosen", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(screen.getByRole("combobox", { name: "Account" }));
    await userEvent.click(await screen.findByRole("option", { name: "No account" }));
    await fillAndSave();
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const [, init] = postCalls()[0] ?? [];
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;

    expect(body).not.toHaveProperty("accountId");
    expect(body.total).toBe("100.00");
  });

  it("reuses the same Idempotency-Key when resubmitting after a network error", async () => {
    let attempts = 0;

    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        attempts += 1;

        if (attempts === 1) {
          throw new TypeError("Failed to fetch");
        }

        return created;
      }

      return catalog[path] ?? [];
    });

    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await fillAndSave();

    expect(await screen.findByText("Could not reach the server. Try saving again.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const keys = postCalls().map(([, init]) => new Headers(init?.headers).get("Idempotency-Key"));

    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).toBe(keys[1]);
  });

  it("edits with a PATCH and no idempotency key", async () => {
    renderForm({ mode: "edit", transaction: created });
    await screen.findByRole("combobox", { name: "Game" });

    expect(screen.getByLabelText("Quantity")).toHaveValue("2");
    expect((screen.getByLabelText("Total") as HTMLInputElement).value.replaceAll("\u00a0", " ")).toBe("$100.00");

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const patch = fetcher.mock.calls.find(([, init]) => init?.method === "PATCH");

    expect(patch?.[0]).toBe("/api/transactions/t1");
    expect(new Headers(patch?.[1]?.headers).has("Idempotency-Key")).toBe(false);
  });

  it("shows the empty Attachments field with its limits", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    const region = screen.getByRole("group", { name: /Attachments/ });

    expect(region).toHaveTextContent("Up to 5 files of 5 MB each: JPG, PNG, WebP, TXT, YAML or JSON.");
    expect(region).toHaveTextContent("0 of 5 files");
  });

  it("adds an image and a text file, shows their names and sizes, and removes one", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.upload(screen.getByLabelText("Choose files"), [jpegFile("shot.jpg"), textFile("notes.txt")]);

    expect(screen.getByRole("button", { name: "Preview shot.jpg" })).toBeInTheDocument();
    expect(screen.getByText("notes.txt")).toBeInTheDocument();
    expect(screen.getByText("4 byte")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Remove shot.jpg" }));

    expect(screen.queryByText("shot.jpg")).not.toBeInTheDocument();
    expect(screen.getByText("notes.txt")).toBeInTheDocument();
  });

  it("refuses a sixth file from the picker and names it", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.upload(
      screen.getByLabelText("Choose files"),
      ["a", "b", "c", "d", "e", "f"].map((name) => textFile(`${name}.txt`)),
    );

    expect(screen.getByRole("group", { name: /Attachments/ })).toHaveTextContent("5 of 5 files");
    expect(screen.getByText("f.txt: limit of 5 files reached")).toBeInTheDocument();
  });

  it("rejects an unsupported type and keeps the other files", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.upload(screen.getByLabelText("Choose files"), jpegFile("keep.jpg"));
    dropFiles(attachmentsRegion(), [new File(["nope"], "notes.gif", { type: "image/gif" })]);

    expect(screen.getByRole("button", { name: "Preview keep.jpg" })).toBeInTheDocument();
    expect(screen.getByText("notes.gif: use JPG, PNG, WebP, TXT, YAML or JSON")).toBeInTheDocument();
  });

  it("accepts exactly 5 MB and rejects one byte more", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    dropFiles(attachmentsRegion(), [
      new File([new Uint8Array(5 * 1024 * 1024)], "exact.yaml", { type: "" }),
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.json", { type: "application/json" }),
      new File([], "empty.txt", { type: "text/plain" }),
    ]);

    expect(screen.getByText("exact.yaml")).toBeInTheDocument();
    expect(screen.getByText("huge.json: larger than 5 MB")).toBeInTheDocument();
    expect(screen.getByText("empty.txt: the file is empty")).toBeInTheDocument();
  });

  it("attaches files dropped on the Attachments region and fills only the free slots", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.upload(screen.getByLabelText("Choose files"), jpegFile("one.jpg"));
    dropFiles(
      attachmentsRegion(),
      ["a", "b", "c", "d", "e"].map((name) => textFile(`${name}.txt`)),
    );

    expect(screen.getByRole("group", { name: /Attachments/ })).toHaveTextContent("5 of 5 files");
    expect(screen.getByText("e.txt: limit of 5 files reached")).toBeInTheDocument();
  });

  it("retries only the failed attachment on the saved transaction without creating it again", async () => {
    let uploads = 0;

    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/transactions" && init?.method === "POST") {
        return created;
      }

      if (path === "/api/transactions/t1/media" && init?.method === "POST") {
        uploads += 1;

        if (uploads === 1) {
          throw new Error("storage unavailable");
        }

        const operationId = init.body instanceof FormData ? init.body.get("operationId") : null;

        return {
          id: "m1",
          url: "/api/transactions/t1/media/m1",
          filename: "notes.txt",
          mediaType: "text/plain; charset=utf-8",
          byteSize: 4,
          operationId,
        };
      }

      return catalog[path] ?? [];
    });

    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await userEvent.upload(screen.getByLabelText("Choose files"), textFile("notes.txt"));
    await fillAndSave();

    expect(await screen.findByText("Upload failed. It will retry on save.")).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const posts = postCalls().map(([path]) => path);
    const operationIds = postCalls().flatMap(([, init]) =>
      init?.body instanceof FormData ? [init.body.get("operationId")] : [],
    );

    expect(posts.filter((path) => path === "/api/transactions")).toHaveLength(1);
    expect(posts.filter((path) => path === "/api/transactions/t1/media")).toHaveLength(2);
    expect(operationIds[0]).toBeTruthy();
    expect(operationIds[1]).toBe(operationIds[0]);
  });

  it("says the file does not fit the storage and finishes once the refused file is removed", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/transactions/t1/media") {
        throw new ApiRequestError(422, {
          code: "STORAGE_LIMIT",
          message: "Full",
          details: { limitBytes: 250 * 1024 * 1024 },
        });
      }

      return init?.method === "POST" || init?.method === "PATCH" ? created : (catalog[path] ?? []);
    });

    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await userEvent.upload(screen.getByLabelText("Choose files"), textFile("notes.txt"));
    await fillAndSave();

    expect(
      await screen.findByText(
        "Does not fit in your attachment storage (250 MB). Delete old attachments to free space.",
      ),
    ).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Remove notes.txt" }));
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    expect(postCalls().filter(([path]) => path === "/api/transactions")).toHaveLength(1);
  });

  it("treats the form as the saved transaction after an attachment fails", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/transactions/t1/media") {
        throw new Error("storage unavailable");
      }

      return init?.method === "POST" || init?.method === "PATCH" ? created : (catalog[path] ?? []);
    });

    renderForm();
    expect(await screen.findByRole("radiogroup", { name: "Record" })).toBeInTheDocument();
    await userEvent.upload(screen.getByLabelText("Choose files"), textFile("notes.txt"));
    await fillAndSave();

    expect(await screen.findByText("Upload failed. It will retry on save.")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Record" })).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Note"), "Paid later");
    await userEvent.click(screen.getByRole("button", { name: "Create transaction" }));

    await waitFor(() =>
      expect(fetcher).toHaveBeenCalledWith("/api/transactions/t1", expect.objectContaining({ method: "PATCH" })),
    );
    expect(postCalls().filter(([path]) => path === "/api/transactions")).toHaveLength(1);
  });

  it("does not attach a file dropped outside Attachments", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    dropFiles(screen.getByLabelText("Note"), [jpegFile("outside.jpg")]);

    expect(screen.queryByRole("button", { name: "Preview outside.jpg" })).not.toBeInTheDocument();
  });
});

function jpegFile(name: string) {
  return new File(["img"], name, { type: "image/jpeg" });
}

function textFile(name: string) {
  return new File(["text"], name, { type: "text/plain" });
}

function attachmentsRegion() {
  const region = document.querySelector("[data-slot=transaction-attachments]");

  if (!(region instanceof HTMLElement)) {
    throw new Error("Attachments region missing");
  }

  return region;
}

function dropFiles(target: Element, files: File[]) {
  fireEvent.drop(target, {
    dataTransfer: {
      files,
      types: ["Files"],
      items: files.map((file) => ({ kind: "file", type: file.type, getAsFile: () => file })),
    },
  });
}
