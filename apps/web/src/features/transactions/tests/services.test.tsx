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

import { ServicesPage } from "../pages/services";
import { SidebarProvider } from "@/components/ui/sidebar";
import { apiFetch } from "@/shared/api/client";
import { filterSearchSchema } from "@/shared/filters/search";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const fightCaves: ServiceTransactionDto = {
  id: "s1",
  recordKind: "SERVICE",
  gameId: "g1",
  accountId: null,
  serverId: null,
  customerId: "cu1",
  serviceId: "sv1",
  serviceCategoryId: "sc1",
  serviceCategory: { id: "sc1", name: "Minigame", icon: "tag" },
  name: "Fight Caves run",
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
  ...fightCaves,
  id: "s2",
  serviceId: "sv2",
  serviceCategoryId: "sc2",
  serviceCategory: { id: "sc2", name: "Quest", icon: "tag" },
  name: "Escort run",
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

const OVERVIEW = {
  inProgress: 3,
  completed: 6,
  canceled: 2,
};

const catalog: Record<string, unknown> = {
  "/api/games": [
    { id: "g1", name: "RuneScape", referenceId: null },
    { id: "g2", name: "Ragnarok", referenceId: null },
  ],
  "/api/service-categories": [
    { id: "sc1", gameId: "g1", name: "Minigame", icon: "tag", referenceId: null },
    { id: "sc2", gameId: "g1", name: "Quest", icon: "tag", referenceId: null },
    { id: "sc3", gameId: "g2", name: "Escort", icon: "tag", referenceId: null },
  ],
  "/api/customers": [{ id: "cu1", name: "Ana Souza", phone: null }],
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

function overviewCalls() {
  return fetcher.mock.calls
    .filter(([path]) => path.startsWith("/api/performance/services-overview?"))
    .map(([path]) => new URLSearchParams(path.split("?")[1]));
}

describe("ServicesPage", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "PATCH") {
        return { ...fightCaves, status: "COMPLETED", completedAt: "2026-12-01T01:00", total: "120.00" };
      }

      if (path.startsWith("/api/transactions?")) {
        return pageOf([fightCaves]);
      }

      if (path.startsWith("/api/performance/services-overview?")) {
        return OVERVIEW;
      }

      return catalog[path] ?? [];
    });
  });

  it("summarizes in progress, completed and canceled services below the controls", async () => {
    renderPage("/?q=caves&customerId=cu1&from=2026-12-01&to=2026-12-31&status=COMPLETED");

    const card = (label: string) => screen.getByText(label, { selector: "p" }).closest("[data-slot=card]");

    await waitFor(() => expect(card("In progress")).toHaveTextContent("3"));

    expect(card("Completed")).toHaveTextContent("6");
    expect(card("Canceled")).toHaveTextContent("2");
    expect(Object.fromEntries(overviewCalls()[0] ?? [])).toEqual({
      q: "caves",
      customerId: "cu1",
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("opens on In progress, asks only for services and keeps the default out of the URL", async () => {
    const router = renderPage();

    expect(await screen.findByText("Minigame")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "In progress" })).toHaveAttribute("aria-selected", "true");

    const params = listCalls()[0];

    expect(params?.get("recordKind")).toBe("SERVICE");
    expect(params?.get("status")).toBe("IN_PROGRESS");
    expect(router.state.location.search).toEqual({});
  });

  it("switches views through the URL, resets the page and omits the status for All", async () => {
    const router = renderPage("/?page=3");

    await screen.findByText("Minigame");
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
    renderPage("/?status=CANCELED&q=night&gameId=g1&customerId=cu1&serviceCategoryId=sc1&page=2&pageSize=10");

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
      serviceCategoryId: "sc1",
      page: "2",
      pageSize: "10",
    });
  });

  it("resets the page when the search changes", async () => {
    const router = renderPage("/?page=2");

    await userEvent.type(await screen.findByRole("searchbox", { name: "Search services" }), "caves");

    await waitFor(() => expect(router.state.location.search).toEqual({ q: "caves" }));
  });

  it("shows the service columns: start, completion, name, status, customer, game and price or rate", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions?") ? pageOf([fightCaves, done]) : (catalog[path] ?? []),
    );
    renderPage("/?status=ALL");

    await screen.findByRole("button", { name: "Complete service Fight Caves run" });
    await screen.findByText("Escort run");

    const rows = screen.getAllByRole("row");
    const fightCavesRow = within(rows.find((row) => within(row).queryByText("Fight Caves run")) as HTMLElement);
    const questRow = within(rows.find((row) => within(row).queryByText("Escort run")) as HTMLElement);

    for (const header of ["Started at", "Completed at", "Service", "Status", "Customer", "Game", "Price", "Total"]) {
      expect(screen.getByRole("columnheader", { name: header })).toBeInTheDocument();
    }

    expect(fightCavesRow.getByText("11/30/2026 10:00 PM")).toBeInTheDocument();
    expect(fightCavesRow.getByText("In progress")).toBeInTheDocument();
    expect(fightCavesRow.getByText("$80.00/hour")).toBeInTheDocument();
    expect(fightCavesRow.getByText("Ana Souza")).toBeInTheDocument();
    expect(fightCavesRow.getByText("RuneScape")).toBeInTheDocument();
    expect(questRow.getByText("Completed")).toBeInTheDocument();
    expect(questRow.getByText("12/01/2026 1:00 AM")).toBeInTheDocument();
    expect(questRow.getAllByText("$50.00")).toHaveLength(2);
    expect(fightCavesRow.queryByText("$120.00")).not.toBeInTheDocument();
  });

  it("offers Complete only on in-progress rows and expands the shared details", async () => {
    fetcher.mockImplementation(async (path) =>
      path.startsWith("/api/transactions?") ? pageOf([fightCaves, done]) : (catalog[path] ?? []),
    );
    renderPage("/?status=ALL");

    expect(await screen.findByRole("button", { name: "Complete service Fight Caves run" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Complete service Escort run" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /details of service Fight Caves run/i }));

    expect(await screen.findByText("Night run")).toBeInTheDocument();
    expect(screen.getByText("1.5 h")).toBeInTheDocument();
  });

  it("completes from the row with the booked hours filled in, and saves only on confirm", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Fight Caves run" }));

    const dialog = await screen.findByRole("dialog", { name: "Complete service" });
    const hours = within(dialog).getByLabelText("Hours worked");

    expect(hours).toHaveValue("1.5");
    expect(within(dialog).getByRole("status")).toHaveTextContent("Total $120.00");
    expect(writes()).toHaveLength(0);

    await userEvent.clear(hours);
    await userEvent.type(hours, "1");

    expect(within(dialog).getByRole("status")).toHaveTextContent("Total $80.00");

    await userEvent.click(within(dialog).getByRole("button", { name: "Complete service" }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]?.[0]).toBe("/api/transactions/s1");
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).toMatchObject({
      recordKind: "SERVICE",
      serviceId: "sv1",
      status: "COMPLETED",
      pricing: "HOURLY",
      billableMinutes: 60,
      completedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("completes a fixed-price service without asking for hours", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "PATCH") {
        return done;
      }

      return path.startsWith("/api/transactions?")
        ? pageOf([{ ...fightCaves, pricing: "FIXED", price: "50.00", billableMinutes: null, calculatedTotal: "50.00" }])
        : (catalog[path] ?? []);
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Fight Caves run" }));

    const dialog = await screen.findByRole("dialog", { name: "Complete service" });

    expect(within(dialog).queryByLabelText("Hours worked")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("status")).toHaveTextContent("Total $50.00");

    await userEvent.click(within(dialog).getByRole("button", { name: "Complete service" }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).toMatchObject({ status: "COMPLETED", pricing: "FIXED" });
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).not.toHaveProperty("billableMinutes");
  });

  it("asks for the hours when completing an hourly service that has none yet", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "PATCH") {
        return done;
      }

      return path.startsWith("/api/transactions?")
        ? pageOf([{ ...fightCaves, billableMinutes: null, calculatedTotal: null }])
        : (catalog[path] ?? []);
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Fight Caves run" }));

    const dialog = await screen.findByRole("dialog", { name: "Complete service" });
    const hours = within(dialog).getByLabelText("Hours worked");

    await userEvent.click(within(dialog).getByRole("button", { name: "Complete service" }));

    expect(await within(dialog).findByText("Enter the hours for this service")).toBeInTheDocument();
    expect(writes()).toHaveLength(0);

    await userEvent.type(hours, "2");
    await userEvent.click(within(dialog).getByRole("button", { name: "Complete service" }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).toMatchObject({ status: "COMPLETED", billableMinutes: 120 });
  });

  it("leaves the record untouched when the completion dialog is dismissed", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Fight Caves run" }));
    await screen.findByRole("dialog", { name: "Complete service" });
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(writes()).toHaveLength(0);
  });

  it("refuses zero hours and keeps the dialog open", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Complete service Fight Caves run" }));

    const dialog = await screen.findByRole("dialog", { name: "Complete service" });
    const hours = within(dialog).getByLabelText("Hours worked");

    await userEvent.clear(hours);
    await userEvent.type(hours, "0");
    await userEvent.click(within(dialog).getByRole("button", { name: "Complete service" }));

    expect(await within(dialog).findByText("Enter the hours for this service")).toBeInTheDocument();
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

    const category = await screen.findByRole("combobox", { name: "Service category" });

    expect(screen.queryByRole("combobox", { name: "Asset" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Type" })).not.toBeInTheDocument();

    await userEvent.click(category);
    await userEvent.click(await screen.findByRole("option", { name: /Quest/ }));

    await waitFor(() => expect(router.state.location.search).toEqual({ serviceCategoryId: "sc2" }));
    await waitFor(() => expect(listCalls().at(-1)?.get("serviceCategoryId")).toBe("sc2"));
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
