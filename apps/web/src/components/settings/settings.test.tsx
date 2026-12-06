import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsPage } from "@/pages/settings";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@/components/layout/page-header", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const fetcher = vi.mocked(apiFetch);

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function renderSettings() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SettingsPage />
    </QueryClientProvider>,
  );
}

describe("Settings", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) =>
      init?.method ? {} : path === "/api/categories" ? [{ id: "c1", name: "Item" }] : [],
    );
  });

  it("lists categories without a password tab", async () => {
    renderSettings();

    expect(await screen.findByLabelText("New category name")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Password" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
  });

  it("creates a category", async () => {
    renderSettings();

    await userEvent.type(await screen.findByLabelText("New category name"), "Currency");
    await userEvent.click(screen.getByRole("button", { name: "Add category" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Currency" });
  });

  it("renames a category", async () => {
    renderSettings();

    await userEvent.click(await screen.findByRole("button", { name: "Rename Item" }));
    await userEvent.clear(screen.getByLabelText("Rename category"));
    await userEvent.type(screen.getByLabelText("Rename category"), "Gear{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories/c1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Gear" });
  });
});
