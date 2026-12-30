import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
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

const ITEM = { id: "c1", gameId: "g1", name: "Item", icon: "package", referenceId: null };
const GEAR = { id: "c2", gameId: "g1", name: "Gear", icon: "shield", referenceId: null };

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

function renderCategories(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(
    <QueryClientProvider client={client}>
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

  it("moves the assets of a category in use to the chosen one and deletes it", async () => {
    let deleted = false;
    const assets = [
      { id: "x1", gameId: "g1", categoryId: "c1", name: "Mithril Sword", referenceId: null },
      { id: "x2", gameId: "g1", categoryId: "c1", name: "Giant Sword", referenceId: null },
    ];

    fetcher.mockImplementation(async (path, init) => {
      if (init?.method === "DELETE") {
        deleted = true;

        return undefined;
      }

      if (path === "/api/assets") {
        return assets.map((asset) => (deleted ? { ...asset, categoryId: "c2" } : asset));
      }

      return path === "/api/categories" ? (deleted ? [GEAR] : [ITEM, GEAR]) : [];
    });
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Item" }));
    const dialog = screen.getByRole("alertdialog");

    expect(await within(dialog).findByText("2 assets use this category. Move them to:")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Move and delete" })).toBeDisabled();

    within(dialog).getByRole("combobox", { name: "Destination category" }).focus();
    await userEvent.keyboard("{Enter}");

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Gear"]);

    await userEvent.keyboard("{Enter}");
    await userEvent.click(within(dialog).getByRole("button", { name: "Move and delete" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(mutations().map(([path, init]) => [path, init?.method])).toEqual([
      ["/api/categories/c1?moveTo=c2", "DELETE"],
    ]);

    await userEvent.click(screen.getByRole("button", { name: "Delete Gear" }));

    expect(await screen.findByText(/^2 assets use this category/)).toBeInTheDocument();
  });

  it("asks for another category when the only one is in use", async () => {
    fetcher.mockImplementation(async (path) =>
      path === "/api/categories"
        ? [ITEM]
        : path === "/api/assets"
          ? [{ id: "x1", gameId: "g1", categoryId: "c1", name: "Mithril Sword", referenceId: null }]
          : [],
    );
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Item" }));
    const dialog = screen.getByRole("alertdialog");

    expect(
      await within(dialog).findByText("1 asset uses this category. Create another category to move it to."),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Delete" })).toBeDisabled();
  });

  it("asks again when the chosen category disappears while the dialog is open", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    fetcher.mockImplementation(async (path) =>
      path === "/api/categories"
        ? [ITEM, GEAR, { ...GEAR, id: "c3", name: "Mount" }]
        : path === "/api/assets"
          ? [{ id: "x1", gameId: "g1", categoryId: "c1", name: "Mithril Sword", referenceId: null }]
          : [],
    );
    renderCategories(client);

    await userEvent.click(await screen.findByRole("button", { name: "Delete Item" }));
    (await screen.findByRole("combobox", { name: "Destination category" })).focus();
    await userEvent.keyboard("{Enter}{Enter}");

    expect(screen.getByRole("button", { name: "Move and delete" })).toBeEnabled();

    act(() => client.setQueryData(["categories"], [ITEM, { ...GEAR, id: "c3", name: "Mount" }]));

    await waitFor(() => expect(screen.getByRole("button", { name: "Move and delete" })).toBeDisabled());
    expect(screen.getByRole("combobox", { name: "Destination category" })).toHaveTextContent("Choose a category");
  });

  it("waits for the assets before allowing the delete", async () => {
    fetcher.mockImplementation((path) =>
      path === "/api/assets" ? new Promise(() => {}) : Promise.resolve(path === "/api/categories" ? [ITEM] : []),
    );
    renderCategories();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Item" }));

    expect(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" })).toBeDisabled();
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
