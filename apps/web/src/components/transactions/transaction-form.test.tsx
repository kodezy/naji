import type { TransactionDto } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransactionForm } from "@/components/transactions/transaction-form";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

const fetcher = vi.mocked(apiFetch);
const suggestion = { gameId: "g1", accountId: "a1", worldId: "w1" };

const catalog: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "Tibia", currencyAssetId: "gold" },
    { id: "g2", name: "Ragnarok", currencyAssetId: null },
  ],
  "/api/accounts": [
    { id: "a1", gameId: "g1", name: "Main" },
    { id: "a2", gameId: "g2", name: "Alt" },
  ],
  "/api/worlds": [
    { id: "w1", gameId: "g1", name: "Antica" },
    { id: "w2", gameId: "g2", name: "Odin" },
  ],
  "/api/categories": [{ id: "c1", name: "Item" }],
  "/api/assets": [
    { id: "x1", gameId: "g1", categoryId: "c1", name: "Magic Sword", isCurrency: false },
    { id: "gold", gameId: "g1", categoryId: "c1", name: "Gold", isCurrency: true },
  ],
  "/api/customers": [{ id: "cu1", name: "Ana Souza", phone: null }],
};

const created: TransactionDto = {
  id: "t1",
  type: "BUY",
  gameId: "g1",
  accountId: "a1",
  assetId: "x1",
  worldId: "w1",
  customerId: null,
  quantity: 2,
  total: "100.00",
  unitPrice: "50.00",
  occurredOn: "2026-12-04",
  description: null,
  costOfSale: null,
  profit: null,
  createdAt: "2026-12-04T10:00:00.000Z",
  asset: { id: "x1", name: "Magic Sword", isCurrency: false },
  account: { id: "a1", name: "Main" },
  world: { id: "w1", name: "Antica" },
  customer: null,
};

const onDone = vi.fn();

function postCalls() {
  return fetcher.mock.calls.filter(([, init]) => init?.method === "POST");
}

function renderForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TransactionForm
        mode="create"
        suggestion={suggestion}
        onDirtyChange={vi.fn()}
        onCancel={vi.fn()}
        onDone={onDone}
        {...props}
      />
    </QueryClientProvider>,
  );
}

async function pickAsset(name: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

async function fillAndSave() {
  await pickAsset("Magic Sword");
  await userEvent.type(screen.getByLabelText("Quantity"), "2");
  await userEvent.type(screen.getByLabelText("Total (R$)"), "100,00");
  await userEvent.click(screen.getByRole("button", { name: "Save transaction" }));
}

describe("TransactionForm", () => {
  beforeEach(() => {
    fetcher.mockReset();
    onDone.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST" || init?.method === "PATCH") {
        return created;
      }

      if (path.startsWith("/api/stocks/balance")) {
        return { quantity: 12, cost: "600.00", averageCost: "50.00" };
      }

      return catalog[path] ?? [];
    });
  });

  it("prefills game, account, and world from the suggestion", async () => {
    renderForm();

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("Tibia"));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("Main"));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "World" })).toHaveTextContent("Antica"));
  });

  it("points to creating the first game when there are none", async () => {
    fetcher.mockImplementation(async () => []);
    renderForm({ suggestion: null });

    expect(await screen.findByRole("link", { name: "Create your first game" })).toBeInTheDocument();
  });

  it("starts empty without a suggestion", async () => {
    renderForm({ suggestion: null });

    expect(await screen.findByRole("combobox", { name: "Game" })).toHaveTextContent("Choose a game");
    expect(screen.getByRole("combobox", { name: "Account" })).toBeDisabled();
  });

  it("focuses the first empty required field on mount", async () => {
    renderForm({ suggestion: null });

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveFocus());
  });

  it("focuses the asset when the suggestion already filled the place", async () => {
    renderForm();

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Asset" })).toHaveFocus());
  });

  it("clears account, world, and asset when the game changes", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await pickAsset("Magic Sword");

    await userEvent.click(screen.getByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "Ragnarok" }));

    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("Choose an account");
    expect(screen.getByRole("combobox", { name: "World" })).toHaveTextContent("Choose a world");
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Search or create an asset");
  });

  it("hides and clears the world for the currency asset", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await pickAsset("Gold");

    expect(screen.queryByRole("combobox", { name: "World" })).not.toBeInTheDocument();
  });

  it("shows the available balance on a sell", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(screen.getByRole("radio", { name: "Sell" }));
    await pickAsset("Magic Sword");

    expect(await screen.findByText(/Available:/)).toHaveTextContent("Available: 12");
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

  it("does not offer to create an asset on a sell", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(screen.getByRole("radio", { name: "Sell" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));
    await userEvent.type(screen.getByPlaceholderText("Search asset"), "Fire Axe");

    expect(screen.queryByRole("option", { name: /Create/ })).not.toBeInTheDocument();
  });

  it("shows validation errors and sends nothing", async () => {
    renderForm();
    await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(screen.getByRole("button", { name: "Save transaction" }));

    expect(await screen.findByText("Choose an asset")).toBeInTheDocument();
    expect(screen.getByText("Enter a whole number above zero")).toBeInTheDocument();
    expect(screen.getByText("Enter an amount above zero, like 1.234,56")).toBeInTheDocument();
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
      accountId: "a1",
      worldId: "w1",
      assetId: "x1",
      quantity: 2,
      total: "100.00",
    });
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

    await userEvent.click(screen.getByRole("button", { name: "Save transaction" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const keys = postCalls().map(([, init]) => new Headers(init?.headers).get("Idempotency-Key"));

    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).toBe(keys[1]);
  });

  it("explains an insufficient balance with a link to the affected sale", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        throw new ApiRequestError(409, {
          code: "INSUFFICIENT_BALANCE",
          message: "The change would leave a sale without enough balance",
          details: { transactionId: "t9", occurredOn: "2026-11-05", available: 2, requested: 4 },
        });
      }

      return catalog[path] ?? [];
    });

    renderForm();
    await screen.findByRole("combobox", { name: "Game" });
    await fillAndSave();

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("5 Nov 2026");
    expect(alert).toHaveTextContent("Magic Sword");
    expect(alert).toHaveTextContent("needs 4");
    expect(alert).toHaveTextContent("only 2");
    expect(screen.getByRole("link", { name: "View sale" })).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("edits with a PATCH and no idempotency key", async () => {
    renderForm({ mode: "edit", transaction: created });
    await screen.findByRole("combobox", { name: "Game" });

    expect(screen.getByLabelText("Quantity")).toHaveValue("2");
    expect(screen.getByLabelText("Total (R$)")).toHaveValue("100,00");

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const patch = fetcher.mock.calls.find(([, init]) => init?.method === "PATCH");

    expect(patch?.[0]).toBe("/api/transactions/t1");
    expect(new Headers(patch?.[1]?.headers).has("Idempotency-Key")).toBe(false);
  });
});
