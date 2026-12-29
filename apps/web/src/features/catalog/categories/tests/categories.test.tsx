import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CategoriesList } from "@/features/catalog/categories/components/categories-list";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

function mutations() {
  return fetcher.mock.calls.filter(([, init]) => init?.method && init.method !== "GET");
}

function Harness() {
  const [creating, setCreating] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setCreating(true)}>
        New category
      </button>
      <CategoriesList gameId="g1" creating={creating} onCreatingChange={setCreating} />
    </>
  );
}

function renderCategories() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>
        <Harness />
      </TooltipProvider>
      <Toaster />
    </QueryClientProvider>,
  );
}

describe("Categories", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path, init) =>
      init?.method
        ? { id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null }
        : path === "/api/categories"
          ? [{ id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null }]
          : [],
    );
  });

  it("lists the game's categories", async () => {
    renderCategories();

    expect(await screen.findByText("Item")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New category" })).toBeInTheDocument();
  });

  it("creates a category with the chosen icon", async () => {
    renderCategories();

    await screen.findByText("Item");
    await userEvent.click(screen.getByRole("button", { name: "New category" }));
    const dialog = await screen.findByRole("dialog", { name: "New asset category" });

    const name = within(dialog).getByLabelText("Name");
    const picker = within(dialog).getByRole("button", { name: "Icon for the new category" });

    expect(name.parentElement?.parentElement).toContainElement(picker);

    await userEvent.click(picker);
    await userEvent.click(screen.getByRole("button", { name: "Coins" }));
    await userEvent.type(name, "Currency");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create category" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({
      gameId: "g1",
      name: "Currency",
      icon: "coins",
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("changes a category icon with the keyboard", async () => {
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Icon for Item" }));

    expect(screen.getByRole("button", { name: "Package" })).toHaveAttribute("aria-pressed", "true");

    screen.getByRole("button", { name: "Package" }).focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories/c1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ icon: "box" });
  });

  it("renames a category and returns focus to Edit", async () => {
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Edit Item" }));
    await userEvent.clear(screen.getByLabelText("Rename category"));
    await userEvent.type(screen.getByLabelText("Rename category"), "Gear{Enter}");

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories/c1");
    expect(JSON.parse(String(mutations()[0]?.[1]?.body))).toEqual({ name: "Gear" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit Item" })).toHaveFocus());
  });

  it("cancels a rename with Escape", async () => {
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Edit Item" }));
    await userEvent.type(screen.getByLabelText("Rename category"), "x{Escape}");

    expect(screen.queryByLabelText("Rename category")).not.toBeInTheDocument();
    expect(mutations()).toHaveLength(0);
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit Item" })).toHaveFocus());
  });

  it("deletes a category after confirming", async () => {
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Item" }));
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));

    expect(mutations()[0]?.[0]).toBe("/api/categories/c1");
    expect(mutations()[0]?.[1]?.method).toBe("DELETE");
  });

  it("explains a category in use with an error toast and keeps the row", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "DELETE") {
        throw new ApiRequestError(409, { code: "IN_USE", message: "The category has assets" });
      }

      return path === "/api/categories"
        ? [{ id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null }]
        : [];
    });
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Item" }));
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    const toast = await screen.findByText(/Category not deleted: .*is in use/);

    expect(toast.closest("[data-type='error']")).not.toBeNull();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByText("Item")).toBeInTheDocument();
    expect(document.querySelector("[role='alert'].text-destructive")).toBeNull();
  });

  it("sends one delete request on a double click", async () => {
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Item" }));
    await userEvent.dblClick(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mutations()).toHaveLength(1));
  });

  it("reports a failed icon change with an error toast and keeps the icon", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "PATCH") {
        throw new ApiRequestError(500, { code: "INTERNAL_ERROR", message: "Unexpected error" });
      }

      return path === "/api/categories"
        ? [{ id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null }]
        : [];
    });
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Icon for Item" }));
    screen.getByRole("button", { name: "Package" }).focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");

    expect(await screen.findByText(/Icon not changed/)).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Icon for Item" }));

    expect(screen.getByRole("button", { name: "Package" })).toHaveAttribute("aria-pressed", "true");
  });

  it("explains an empty list", async () => {
    fetcher.mockImplementation(async () => []);
    renderCategories();

    expect(await screen.findByText("No categories yet")).toBeInTheDocument();
  });
});
