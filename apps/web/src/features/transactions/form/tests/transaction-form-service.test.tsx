import type { ServiceTransactionDto } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { TransactionForm } from "@/features/transactions/form/components/transaction-form";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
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
  "/api/servers": [{ id: "w1", gameId: "g1", name: "World 301", referenceId: null }],
  "/api/categories": [{ id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null }],
  "/api/assets": [{ id: "x1", gameId: "g1", categoryId: "c1", name: "Mithril Sword", referenceId: null }],
  "/api/customers": [{ id: "cu1", name: "Ana Souza", phone: null, communities: [] }],
  "/api/services": [
    { id: "sv1", gameId: "g1", serviceCategoryId: "s1", name: "Barrows chests", referenceId: null },
    { id: "sv2", gameId: "g1", serviceCategoryId: "s2", name: "Barrows Gloves", referenceId: null },
    { id: "sv3", gameId: "g2", serviceCategoryId: "s3", name: "Escort run", referenceId: null },
  ],
  "/api/service-categories": [
    { id: "s1", gameId: "g1", name: "Minigame", icon: "tag", referenceId: null },
    { id: "s2", gameId: "g1", name: "Quest", icon: "tag", referenceId: null },
    { id: "s3", gameId: "g2", name: "Escort", icon: "tag", referenceId: null },
  ],
};

const saved: ServiceTransactionDto = {
  id: "t9",
  recordKind: "SERVICE",
  gameId: "g1",
  accountId: null,
  serverId: null,
  customerId: null,
  serviceId: "sv1",
  serviceCategoryId: "s1",
  serviceCategory: { id: "s1", name: "Minigame", icon: "tag" },
  name: "Barrows chests",
  status: "IN_PROGRESS",
  pricing: "FIXED",
  price: "80.00",
  billableMinutes: null,
  startedAt: "2026-12-04T10:00",
  completedAt: null,
  occurredOn: "2026-12-04T10:00",
  calculatedTotal: null,
  total: null,
  profit: null,
  description: null,
  createdAt: "2026-12-04T10:00:00.000Z",
  account: null,
  server: null,
  customer: null,
  media: [],
};

const onDone = vi.fn();

function writes() {
  return fetcher.mock.calls.filter(([, init]) => init?.method === "POST" || init?.method === "PATCH");
}

function body(index = 0) {
  return JSON.parse(String(writes()[index]?.[1]?.body));
}

function renderForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TransactionForm mode="create" initialGameId="g1" onDirtyChange={vi.fn()} onDone={onDone} {...props} />
      <Toaster />
    </QueryClientProvider>,
  );
}

async function openForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  renderForm(props);
  await screen.findByRole("combobox", { name: "Game" });
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
}

async function chooseCategory(name: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Category" }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

async function chooseService(name = "Barrows chests") {
  await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

async function createService(name: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
  await userEvent.type(screen.getByPlaceholderText("Search service"), name);
  await userEvent.click(await screen.findByRole("option", { name: `Create '${name}'` }));
}

async function chooseStatus(name: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Status" }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

async function setTime(label: string, time: string) {
  await userEvent.click(screen.getByLabelText(label));
  fireEvent.change(await screen.findByLabelText("Time"), { target: { value: time } });
  await userEvent.keyboard("{Escape}");
}

const submit = () => userEvent.click(screen.getByRole("button", { name: /Create transaction|Save changes/ }));

describe("TransactionForm in Service mode", () => {
  beforeEach(() => {
    fetcher.mockReset();
    onDone.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST" || init?.method === "PATCH") {
        return saved;
      }

      if (path.startsWith("/api/inventory/balance")) {
        return { quantity: 0, cost: "0.00", averageCost: null, stocks: [] };
      }

      return catalog[path] ?? [];
    });
  });

  it("opens in Asset mode with a Record selector and no service fields", async () => {
    await openForm();

    expect(screen.getByRole("radio", { name: "Asset" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Service" })).not.toBeChecked();
    expect(screen.getByRole("combobox", { name: "Asset" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument();
  });

  it("switches in place by keyboard and keeps focus on the selector", async () => {
    await openForm();

    const asset = screen.getByRole("radio", { name: "Asset" });

    asset.focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");

    expect(screen.getByRole("radio", { name: "Service" })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "Service" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Asset" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Service" })).toHaveFocus();
  });

  it("opens directly in Service mode when asked", async () => {
    await openForm({ initialKind: "SERVICE" });

    expect(screen.getByRole("radio", { name: "Service" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Fixed" })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("In progress");
    expect(screen.getByRole("combobox", { name: "Service" })).toHaveTextContent("Search or create a service");
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Hours")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Completed at")).not.toBeInTheDocument();
  });

  it("keeps each mode's draft and the staged files when switching back and forth", async () => {
    await openForm();

    await userEvent.clear(screen.getByLabelText("Quantity"));
    await userEvent.type(screen.getByLabelText("Quantity"), "7");
    await userEvent.upload(
      screen.getByLabelText("Choose files"),
      new File(["log"], "notes.txt", { type: "text/plain" }),
    );
    await userEvent.click(screen.getByRole("radio", { name: "Service" }));
    await userEvent.type(screen.getByLabelText("Price"), "80,00");

    expect(screen.getByText("notes.txt")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Asset" }));

    expect(screen.getByLabelText("Quantity")).toHaveValue("7");
    expect(screen.getByText("notes.txt")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Service" }));

    expect(screen.getByLabelText("Price")).toHaveValue("$80.00");
    expect(screen.getByText("notes.txt")).toBeInTheDocument();
  });

  it("validates only the visible mode and creates a fixed-price service", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService();
    await userEvent.type(screen.getByLabelText("Price"), "80,00");
    await userEvent.click(screen.getByRole("combobox", { name: "Customer" }));
    await userEvent.click(await screen.findByRole("option", { name: "Ana Souza" }));
    await userEvent.type(screen.getByLabelText("Note"), "Night run");
    await submit();

    await waitFor(() => expect(onDone).toHaveBeenCalled());

    expect(writes()[0]?.[0]).toBe("/api/transactions");
    expect(body()).toEqual({
      recordKind: "SERVICE",
      gameId: "g1",
      serviceId: "sv1",
      status: "IN_PROGRESS",
      pricing: "FIXED",
      price: "80.00",
      startedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
      customerId: "cu1",
      description: "Night run",
    });
  });

  it("asks for a service, then registers a new one with its category", async () => {
    await openForm({ initialKind: "SERVICE" });

    await userEvent.type(screen.getByLabelText("Price"), "80,00");
    await submit();

    expect(await screen.findByText("Choose a service")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Service" })).toHaveFocus());
    expect(writes()).toHaveLength(0);

    await createService("Quest Cape");

    expect(screen.getByRole("combobox", { name: "Service" })).toHaveTextContent("New: Quest Cape");

    await submit();

    await waitFor(() => expect(screen.getAllByText("Choose a category")).toHaveLength(2));
    expect(writes()).toHaveLength(0);

    await chooseCategory("Quest");
    await submit();
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    expect(body()).toMatchObject({ newService: { name: "Quest Cape", serviceCategoryId: "s2" } });
    expect(body()).not.toHaveProperty("serviceId");
  });

  it("lists only registered services in a known game and creates one by name", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "POST") {
        return saved;
      }

      return path === "/api/games" ? [{ id: "g1", name: "RuneScape", referenceId: "r1" }] : (catalog[path] ?? []);
    });
    await openForm({ initialKind: "SERVICE" });
    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Barrows chests",
      "Barrows Gloves",
    ]);

    await userEvent.type(screen.getByPlaceholderText("Search service"), "Slayer task");
    await userEvent.click(screen.getByRole("option", { name: "Create 'Slayer task'" }));
    await chooseCategory("Minigame");
    await userEvent.type(screen.getByLabelText("Price"), "80,00");
    await submit();
    await waitFor(() => expect(writes()).toHaveLength(1));

    expect(body().newService).toEqual({ name: "Slayer task", serviceCategoryId: "s1" });
    expect(fetcher.mock.calls.some(([path]) => path.startsWith("/api/reference"))).toBe(false);
  });

  it("says a game has no services until a name is typed", async () => {
    fetcher.mockImplementation(async (path) => (path === "/api/services" ? [] : (catalog[path] ?? [])));
    await openForm({ initialKind: "SERVICE" });
    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));

    expect(screen.getByText("No services yet. Type a name to create one.")).toBeInTheDocument();
  });

  it("offers the registered service in place of creating a known equivalent", async () => {
    await openForm({ initialKind: "SERVICE" });

    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
    await userEvent.type(screen.getByPlaceholderText("Search service"), "bARROWS cHESTS");

    expect(screen.queryByRole("option", { name: /Create/ })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("option", { name: "Barrows chests" }));
    expect(screen.getByRole("combobox", { name: "Service" })).toHaveTextContent("Barrows chests");
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument();
  });

  it("keeps the form values after a duplicate service name and refreshes the registered services", async () => {
    let hasWinner = false;

    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/services" && hasWinner) {
        return [{ id: "new", gameId: "g1", serviceCategoryId: "s1", name: "QUEST CAPE", referenceId: null }];
      }

      if (init?.method === "POST") {
        hasWinner = true;

        throw new ApiRequestError(409, {
          code: "DUPLICATE_NAME",
          message: "A record with this name already exists",
          details: { field: "serviceId" },
        });
      }

      return catalog[path] ?? [];
    });
    await openForm({ initialKind: "SERVICE" });
    await createService("Quest Cape");
    await chooseCategory("Quest");
    await userEvent.type(screen.getByLabelText("Price"), "80,00");
    await submit();

    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
    await userEvent.type(screen.getByPlaceholderText("Search service"), "cape");

    expect(await screen.findByRole("option", { name: "QUEST CAPE" })).toBeInTheDocument();
    expect(screen.getByLabelText("Price")).toHaveValue("$80.00");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("fills the saved service when editing and does not offer to create one", async () => {
    await openForm({ mode: "edit", transaction: { ...saved, name: "Barrows Gloves", serviceId: "sv2" } });

    expect(screen.getByRole("combobox", { name: "Service" })).toHaveTextContent("Barrows Gloves");

    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
    await userEvent.type(screen.getByPlaceholderText("Search service"), "Quest Cape");

    expect(screen.queryByRole("option", { name: /Create/ })).not.toBeInTheDocument();
  });

  it("focuses the first invalid field and keeps the entered values", async () => {
    await openForm({ initialKind: "SERVICE" });

    await userEvent.type(screen.getByLabelText("Note"), "Kept");
    await submit();

    expect(await screen.findByText("Choose a service")).toBeInTheDocument();
    expect(screen.getByText("Enter an amount above zero, like 1,234.56")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Service" })).toHaveFocus());
    expect(screen.getByLabelText("Note")).toHaveValue("Kept");
    expect(writes()).toHaveLength(0);
  });

  it("calculates an hourly estimate with half-even rounding and creates a completed service", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService("Barrows Gloves");
    await userEvent.click(screen.getByRole("radio", { name: "Hourly" }));
    await userEvent.type(screen.getByLabelText("Hourly rate"), "80,00");
    await userEvent.type(screen.getByLabelText("Hours"), "1,5");

    expect(screen.getByRole("status")).toHaveTextContent("Estimated total $120.00");

    await chooseStatus("Completed");

    expect(screen.getByRole("status")).toHaveTextContent("Total $120.00");
    expect(screen.getByText("Completed at")).toBeInTheDocument();

    await submit();
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    expect(body()).toMatchObject({
      recordKind: "SERVICE",
      serviceId: "sv2",
      status: "COMPLETED",
      pricing: "HOURLY",
      price: "80.00",
      billableMinutes: 90,
      completedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    });
  });

  it.each([
    ["1,50", "0,02", "$0.02"],
    ["0,90", "0,02", "$0.02"],
    ["2,10", "0,02", "$0.04"],
  ])("rounds the estimate of %s per hour for %s hours once to cents", async (rate, hours, expected) => {
    await openForm({ initialKind: "SERVICE" });
    await userEvent.click(screen.getByRole("radio", { name: "Hourly" }));
    await userEvent.type(screen.getByLabelText("Hourly rate"), rate);
    await userEvent.type(screen.getByLabelText("Hours"), hours);

    expect(screen.getByRole("status")).toHaveTextContent(`Estimated total ${expected}`);
  });

  it("saves an hourly service in progress without hours", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService();
    await userEvent.click(screen.getByRole("radio", { name: "Hourly" }));
    await userEvent.type(screen.getByLabelText("Hourly rate"), "80,00");
    await submit();

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(body()).toMatchObject({ status: "IN_PROGRESS", pricing: "HOURLY", price: "80.00" });
    expect(body()).not.toHaveProperty("billableMinutes");
  });

  it("requires the hours of an hourly service once it is completed", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService();
    await userEvent.click(screen.getByRole("radio", { name: "Hourly" }));
    await userEvent.type(screen.getByLabelText("Hourly rate"), "80,00");
    await chooseStatus("Completed");
    await submit();

    expect(await screen.findByText("Enter the hours for this service")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Hours")).toHaveFocus());
    expect(writes()).toHaveLength(0);
  });

  it("refuses a completed hourly total that rounds to zero and an invalid duration", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService();
    await userEvent.click(screen.getByRole("radio", { name: "Hourly" }));
    await userEvent.type(screen.getByLabelText("Hourly rate"), "0,30");
    await userEvent.type(screen.getByLabelText("Hours"), "0,02");
    await chooseStatus("Completed");
    await submit();

    expect(await screen.findByText("At this rate and time the total rounds to zero")).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText("Hours"));
    await userEvent.type(screen.getByLabelText("Hours"), "1h");
    await submit();

    expect(await screen.findByText("Enter hours like 2 or 1.5")).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("rejects an amount above the storage range", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService();
    await userEvent.type(screen.getByLabelText("Price"), "100000000000000");
    await submit();

    expect(await screen.findByText("The amount is too large")).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("rejects a completion before the start", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService();
    await userEvent.type(screen.getByLabelText("Price"), "80,00");
    await chooseStatus("Completed");

    await setTime("Started at", "23:59");
    await setTime("Completed at", "00:01");
    await submit();

    expect(await screen.findByText("Completion must not be before the start")).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("clears the service and the other game's records when the game changes", async () => {
    await openForm({ initialKind: "SERVICE" });

    await chooseService();
    await userEvent.click(screen.getByRole("combobox", { name: "Account" }));
    await userEvent.click(await screen.findByRole("option", { name: "Main" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Game" }));
    await userEvent.click(await screen.findByRole("option", { name: "Ragnarok" }));

    expect(screen.getByRole("combobox", { name: "Service" })).toHaveTextContent("Search or create a service");
    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("No account");

    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));

    expect(screen.getByRole("option", { name: "Escort run" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Barrows chests" })).not.toBeInTheDocument();
  });

  it("tells the player when a new service has no category to join", async () => {
    fetcher.mockImplementation(async (path) => (path === "/api/service-categories" ? [] : (catalog[path] ?? [])));
    await openForm({ initialKind: "SERVICE" });
    await createService("Quest Cape");

    expect(screen.getByText(/no service categories yet/)).toBeInTheDocument();
  });

  it("keeps a Sell's automatic location with the Asset draft", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method) {
        return saved;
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
                cost: "1.00",
                averageCost: "1.00",
              },
            ]
          : [];

        return { quantity: path.includes("accountId=a1") ? 1 : 0, cost: "1.00", averageCost: "1.00", stocks };
      }

      return catalog[path] ?? [];
    });
    await openForm();
    await userEvent.click(screen.getByRole("radio", { name: "Sell" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Asset" }));
    await userEvent.click(await screen.findByRole("option", { name: "Mithril Sword" }));

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("Main"));

    await userEvent.click(screen.getByRole("radio", { name: "Service" }));

    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("No account");
    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("No server");

    await userEvent.click(screen.getByRole("radio", { name: "Asset" }));

    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("Main");
    expect(screen.getByRole("combobox", { name: "Server" })).toHaveTextContent("World 301");
  });

  it("keeps a location the player chose explicitly across modes", async () => {
    await openForm();
    await userEvent.click(screen.getByRole("combobox", { name: "Account" }));
    await userEvent.click(await screen.findByRole("option", { name: "Main" }));
    await userEvent.click(screen.getByRole("radio", { name: "Service" }));

    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("Main");
  });

  describe("editing", () => {
    const completed: ServiceTransactionDto = {
      ...saved,
      status: "COMPLETED",
      pricing: "HOURLY",
      price: "80.00",
      billableMinutes: 90,
      completedAt: "2026-12-04T11:30",
      occurredOn: "2026-12-04T11:30",
      calculatedTotal: "120.00",
      total: "120.00",
      profit: "120.00",
    };

    it("opens in the stored kind without a selector and fills the saved values", async () => {
      await openForm({ mode: "edit", transaction: completed });

      expect(screen.queryByRole("radio", { name: "Asset" })).not.toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Service" })).toHaveTextContent("Barrows chests");
      expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("Completed");
      expect(screen.getByRole("radio", { name: "Hourly" })).toBeChecked();
      expect(screen.getByLabelText("Hours")).toHaveValue("1.5");
      expect(screen.getByRole("status")).toHaveTextContent("Total $120.00");
    });

    it("clears the completion when the service is reopened", async () => {
      await openForm({ mode: "edit", transaction: completed });
      await chooseStatus("In progress");

      expect(screen.queryByText("Completed at")).not.toBeInTheDocument();

      await submit();
      await waitFor(() => expect(onDone).toHaveBeenCalled());

      expect(writes()[0]?.[0]).toBe("/api/transactions/t9");
      expect(writes()[0]?.[1]?.method).toBe("PATCH");
      expect(body()).toMatchObject({
        recordKind: "SERVICE",
        serviceId: "sv1",
        status: "IN_PROGRESS",
        billableMinutes: 90,
      });
      expect(body()).not.toHaveProperty("completedAt");
    });
  });
});
