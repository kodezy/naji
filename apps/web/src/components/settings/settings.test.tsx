import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsPage } from "@/pages/settings";
import { apiFetch } from "@/shared/api/client";
import { authClient } from "@/shared/auth/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@/shared/auth/client", () => ({ authClient: { changePassword: vi.fn() } }));

vi.mock("@/components/layout/page-header", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const fetcher = vi.mocked(apiFetch);
const changePassword = vi.mocked(authClient.changePassword);

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function renderSettings(tab: "categories" | "password") {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SettingsPage tab={tab} onTabChange={vi.fn()} />
    </QueryClientProvider>,
  );
}

async function fillPasswords(current: string, next: string, confirm: string) {
  await userEvent.type(screen.getByLabelText("Current password"), current);
  await userEvent.type(screen.getByLabelText("New password"), next);
  await userEvent.type(screen.getByLabelText("Confirm new password"), confirm);
  await userEvent.click(screen.getByRole("button", { name: "Change password" }));
}

describe("Settings", () => {
  beforeEach(() => {
    fetcher.mockReset();
    changePassword.mockReset();
    fetcher.mockImplementation(async (path, init) =>
      init?.method ? {} : path === "/api/categories" ? [{ id: "c1", name: "Item" }] : [],
    );
  });

  it("opens the tab from the URL", async () => {
    renderSettings("password");

    expect(screen.getByRole("tab", { name: "Password" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("Current password")).toBeInTheDocument();
  });

  it("creates a category", async () => {
    renderSettings("categories");

    await userEvent.type(await screen.findByLabelText("New category name"), "Currency");
    await userEvent.click(screen.getByRole("button", { name: "Add category" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Currency" });
  });

  it("renames a category", async () => {
    renderSettings("categories");

    await userEvent.click(await screen.findByRole("button", { name: "Rename Item" }));
    await userEvent.clear(screen.getByLabelText("Rename category"));
    await userEvent.type(screen.getByLabelText("Rename category"), "Gear{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories/c1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Gear" });
  });

  it("changes the password and revokes the other sessions", async () => {
    changePassword.mockResolvedValue({ data: {}, error: null } as never);
    renderSettings("password");

    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "new-horse-battery-1");

    await waitFor(() => expect(changePassword).toHaveBeenCalled());

    expect(changePassword).toHaveBeenCalledWith({
      currentPassword: "correct-horse-battery",
      newPassword: "new-horse-battery-1",
      revokeOtherSessions: true,
    });
  });

  it("shows the error for a wrong current password", async () => {
    changePassword.mockResolvedValue({ data: null, error: { message: "Invalid password" } } as never);
    renderSettings("password");

    await fillPasswords("wrong-password-1", "new-horse-battery-1", "new-horse-battery-1");

    expect(await screen.findByText("Invalid password")).toBeInTheDocument();
  });

  it("does not submit when the confirmation differs", async () => {
    renderSettings("password");

    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "different-horse-1");

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });
});
