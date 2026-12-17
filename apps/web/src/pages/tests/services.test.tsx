import type { ServiceTransactionDto } from "@naji/schemas";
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

import { ServicesPage } from "../services";
import { SidebarProvider } from "@/components/ui/sidebar";
import { apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const hunt: ServiceTransactionDto = {
  id: "s1",
  recordKind: "SERVICE",
  gameId: "g1",
  accountId: null,
  serverId: null,
  customerId: "cu1",
  serviceTypeId: "st1",
  serviceType: { id: "st1", name: "Hunt" },
  status: "IN_PROGRESS",
  pricing: "HOURLY",
  price: "80.00",
  billableMinutes: 90,
  startedAt: "2026-11-30T22:00",
  completedAt: null,
  occurredOn: "2026-11-30T22:00",
  calculatedTotal: "120.00",
  total: null,
  profit: null,
  description: "Night run",
  createdAt: "2026-12-01T10:00:00.000Z",
  account: null,
  server: null,
  customer: { id: "cu1", name: "Ana Souza" },
  media: [],
};

const done: ServiceTransactionDto = {
  ...hunt,
  id: "s2",
  serviceTypeId: "st2",
  serviceType: { id: "st2", name: "Quest" },
  status: "COMPLETED",
  pricing: "FIXED",
  price: "50.00",
  billableMinutes: null,
  completedAt: "2026-12-01T01:00",
  occurredOn: "2026-12-01T01:00",
  calculatedTotal: "50.00",
  total: "50.00",
  profit: "50.00",
};

function pageOf(items: ServiceTransactionDto[]) {
  return { items, page: 1, pageSize: 25, total: items.length };
}

function renderPage(url = "/") {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: () => (
      <SidebarProvider>
        <ServicesPage />
      </SidebarProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
}

function listCalls() {
  return fetcher.mock.calls
    .filter(([path, init]) => path.startsWith("/api/transactions?") && !init?.method)
    .map(([path]) => new URLSearchParams(path.split("?")[1]));
}

function writes() {
  return fetcher.mock.calls.filter(([, init]) => init?.method === "PATCH" || init?.method === "POST");
}

const catalog: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "Tibia" },
    { id: "g2", name: "Ragnarok" },
  ],
  "/api/service-types": [
    { id: "st1", gameId: "g1", name: "Hunt" },
    { id: "st2", gameId: "g1", name: "Quest" },
    { id: "st3", gameId: "g2", name: "Escort" },
  ],
  "/api/customers": [{ id: "cu1", name: "Ana Souza", phone: null }],
};

describe("ServicesPage", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "PATCH") {
        return { ...hunt, status: "COMPLETED", completedAt: "2026-12-01T01:00", total: "120.00" };
      }

      if (path.startsWith("/api/transactions?")) {
        return pageOf([hunt]);
      }

      return catalog[path] ?? [];
    });
  });

  it("opens on In progress, asks only for services and keeps the default out of the URL", async () => {
    const router = renderPage();

    expect(await screen.findByText("Hunt")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "In progress" })).toHaveAttribute("aria-selected", "true");

    const params = listCalls()[0];

    expect(params?.get("recordKind")).toBe("SERVICE");
    expect(params?.get("status")).toBe("IN_PROGRESS");
    expect(router.state.location.search).toEqual({});
  });

  it("switches views through the URL, resets the page and omits the status for All", async () => {
    const router = renderPage("/?page=3");

    await screen.findByText("Hunt");
    await userEvent.click(screen.getByRole("tab", { name: "Completed" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ status: "COMPLETED" }));
    await waitFor(() => expect(listCalls().at(-1)?.get("status")).toBe("COMPLETED"));
    expect(listCalls().at(-1)?.get("page")).toBe("1");

    await userEvent.click(screen.getByRole("tab", { name: "All" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ status: "ALL" }));
    await waitFor(() => expect(listCalls().at(-1)?.has("status")).toBe(false));
    expect(listCalls().at(-1)?.get("recordKind")).toBe("SERVICE");

    await userEvent.click(screen.getByRole("tab", { name: "Canceled" }));
    await waitFor(() => expect(listCalls().at(-1)?.get("status")).toBe("CANCELED"));

    await userEvent.click(screen.getByRole("tab", { name: "In progress" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    await waitFor(() => expect(listCalls().at(-1)?.get("status")).toBe("IN_PROGRESS"));
  });

  it("restores the view, search, filters and pagination from the URL", async () => {
    renderPage("/?status=CANCELED&q=night&gameId=g1&customerId=cu1&serviceTypeId=st1&page=2&pageSize=10");

    await screen.findByRole("tab", { name: "Canceled" });
    await waitFor(() => expect(listCalls()).not.toHaveLength(0));

    expect(screen.getByRole("tab", { name: "Canceled" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("searchbox", { name: "Search services" })).toHaveValue("night");
    expect(Object.fromEntries(listCalls()[0] ?? [])).toEqual({
      recordKind: "SERVICE",
      status: "CANCELED",
      q: "night",
      gameId: "g1",
      customerId: "cu1",
      serviceTypeId: "st1",
      page: "2",
      pageSize: "10",
    });
  });

  it("resets the page when the search changes", async () => {
    const router = renderPage("/?page=2");

    await userEvent.type(await screen.findByRole("searchbox", { name: "Search services" }), "hunt");

    await waitFor(() => expect(router.state.location.search).toEqual({ q: "hunt" }));
  });

  it("shows the service columns: start, completion, name, status, customer, game and price or rate", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions?") ? pageOf([hunt, done]) : (catalog[path] ?? []),
    );
    renderPage("/?status=ALL");

    await screen.findByRole("button", { name: "Complete service Hunt" });
    await screen.findByRole("cell", { name: "Quest" });

    const rows = screen.getAllByRole("row");
    const huntRow = within(rows.find((row) => within(row).queryByText("Hunt")) as HTMLElement);
    const questRow = within(rows.find((row) => within(row).queryByText("Quest")) as HTMLElement);

    for (const header of [
      "Started at",
      "Completed at",
      "Service",
      "Status",
      "Customer",
      "Game",
      "Price or rate",
      "Total",
    ]) {
      expect(screen.getByRole("columnheader", { name: header })).toBeInTheDocument();
    }

    expect(huntRow.getByText("11/30/2026 10:00 PM")).toBeInTheDocument();
    expect(huntRow.getByText("In progress")).toBeInTheDocument();
    expect(huntRow.getByText("$80.00 per hour")).toBeInTheDocument();
    expect(huntRow.getByText("Ana Souza")).toBeInTheDocument();
    expect(huntRow.getByText("Tibia")).toBeInTheDocument();
    expect(questRow.getByText("Completed")).toBeInTheDocument();
    expect(questRow.getByText("12/01/2026 1:00 AM")).toBeInTheDocument();
    expect(questRow.getAllByText("$50.00")).toHaveLength(2);
    expect(huntRow.queryByText("$120.00")).not.toBeInTheDocument();
  });

  it("offers Complete only on in-progress rows and expands the shared details", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions?") ? pageOf([hunt, done]) : (catalog[path] ?? []),
    );
    renderPage("/?status=ALL");

    expect(await screen.findByRole("button", { name: "Complete service Hunt" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Complete service Quest" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /details of service Hunt/i }));

    expect(await screen.findByText("Night run")).toBeInTheDocument();
    expect(screen.getByText("1h 30min")).toBeInTheDocument();
  });

  it("completes through the edit form and persists only on Save", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Hunt" }));

    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" });

    expect(within(dialog).getByRole("radio", { name: "Completed" })).toBeChecked();
    expect(within(dialog).getByLabelText("Hours")).toHaveValue("1");
    expect(within(dialog).getByRole("status")).toHaveTextContent("Total $120.00");
    expect(writes()).toHaveLength(0);

    await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]?.[0]).toBe("/api/transactions/s1");
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).toMatchObject({
      recordKind: "SERVICE",
      status: "COMPLETED",
      pricing: "HOURLY",
      billableMinutes: 90,
      completedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    });
  });

  it("leaves the record untouched when the completion form is dismissed", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Hunt" }));
    await screen.findByRole("dialog", { name: "Edit transaction" });
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(writes()).toHaveLength(0);
  });

  it("asks for the billable time before completing an hourly service without one", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions?")
        ? pageOf([{ ...hunt, billableMinutes: null, calculatedTotal: null }])
        : (catalog[path] ?? []),
    );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Hunt" }));

    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" });

    await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(await within(dialog).findByText("Enter the billable time to complete this service")).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("opens New service in Service mode with the page's game scope", async () => {
    renderPage("/?gameId=g2");

    await userEvent.click(await screen.findByRole("button", { name: "New service" }));

    const dialog = await screen.findByRole("dialog", { name: "New transaction" });

    expect(within(dialog).getByRole("radio", { name: "Service" })).toBeChecked();
    await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "Game" })).toHaveTextContent("Ragnarok"));
  });

  it("filters by service category, scoped to service categories only", async () => {
    const router = renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Filters/ }));

    const category = await screen.findByRole("combobox", { name: "Category" });

    expect(screen.queryByRole("combobox", { name: "Asset" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Type" })).not.toBeInTheDocument();

    await userEvent.click(category);
    await userEvent.click(await screen.findByRole("option", { name: /Quest/ }));

    await waitFor(() => expect(router.state.location.search).toEqual({ serviceTypeId: "st2" }));
    await waitFor(() => expect(listCalls().at(-1)?.get("serviceTypeId")).toBe("st2"));
  });

  it.each([
    ["", "No services in progress"],
    ["?status=COMPLETED", "No completed services"],
    ["?status=CANCELED", "No canceled services"],
    ["?status=ALL", "No services yet"],
  ])("explains an empty %s view and offers New service", async (query, title) => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions?") ? pageOf([]) : (catalog[path] ?? []),
    );
    renderPage(`/${query}`);

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New service" }).length).toBeGreaterThan(0);
  });

  it("explains an empty filtered result and clears the filters", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions?") ? pageOf([]) : (catalog[path] ?? []),
    );
    const router = renderPage("/?q=zzz");

    expect(await screen.findByText("No services match")).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0] as HTMLElement);

    await waitFor(() => expect(router.state.location.search).toEqual({}));
  });
});
