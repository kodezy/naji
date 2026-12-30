import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Globe } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CatalogCreateDialog } from "@/features/catalog/components/catalog-create-dialog";
import { CatalogList } from "@/features/catalog/components/catalog-list";
import { ApiRequestError } from "@/shared/api/client";

describe("CatalogCreateDialog", () => {
  it("shows the create form when open", () => {
    render(<CatalogCreateDialog noun="server" open onOpenChange={vi.fn()} onCreate={vi.fn()} />);

    const dialog = screen.getByRole("dialog", { name: "New server" });

    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription("Enter a name.");
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
  });
});

const listProps = {
  noun: "server" as const,
  items: [{ id: "w1", name: "World 301" }],
  loading: false,
  failed: false,
  creating: false,
  emptyIcon: Globe,
  onCreatingChange: vi.fn(),
  onRetry: vi.fn(),
  onCreate: vi.fn(),
  onRename: vi.fn(),
  onDelete: vi.fn(),
};

describe("CatalogList create", () => {
  it("asks to open the create dialog from the empty state", async () => {
    const onCreatingChange = vi.fn();

    render(<CatalogList {...listProps} items={[]} onCreatingChange={onCreatingChange} />);

    await userEvent.click(screen.getByRole("button", { name: "New server" }));

    expect(onCreatingChange).toHaveBeenCalledWith(true);
  });

  it("has no add button inside the content when there are items", () => {
    render(
      <TooltipProvider>
        <CatalogList {...listProps} />
      </TooltipProvider>,
    );

    expect(screen.queryByRole("button", { name: /^(Add|New) server$/ })).not.toBeInTheDocument();
  });

  it("opens the create dialog inside tabs", async () => {
    render(
      <TooltipProvider>
        <Tabs value="servers">
          <TabsList>
            <TabsTrigger value="servers">Servers</TabsTrigger>
          </TabsList>
          <TabsContent value="servers">
            <CatalogList {...listProps} creating />
          </TabsContent>
        </Tabs>
      </TooltipProvider>,
    );

    const dialog = await screen.findByRole("dialog", { name: "New server" });

    expect(dialog).toHaveAccessibleDescription("Enter a name.");
    expect(dialog).not.toHaveTextContent("A server or realm.");
  });

  it("shows skeleton rows while loading and never the empty state", () => {
    const { container } = render(<CatalogList {...listProps} items={[]} loading />);

    expect(container.querySelector("[data-slot='catalog-loading']")).not.toBeNull();
    expect(screen.queryByText("No servers yet")).not.toBeInTheDocument();
  });

  it("shows an error with Try again when the load fails", async () => {
    const onRetry = vi.fn();

    render(<CatalogList {...listProps} items={[]} failed onRetry={onRetry} />);

    expect(screen.queryByText("No servers yet")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalled();
  });
});

describe("CatalogList asset names", () => {
  const assets = [
    { id: "x1", name: "Gold" },
    { id: "x2", name: "Shield" },
  ];
  const duplicate = new ApiRequestError(409, { code: "DUPLICATE_NAME", message: "Name already exists" });

  it("shows the registered spelling and keeps a server duplicate on the name field", async () => {
    const onCreate = vi.fn().mockRejectedValue(duplicate);
    render(
      <TooltipProvider>
        <CatalogList {...listProps} noun="asset" items={assets} creating onCreate={onCreate} />
      </TooltipProvider>,
    );

    const name = screen.getByRole("textbox", { name: "Name" });
    await userEvent.type(name, "  gOLD  ");

    expect(name).toHaveAccessibleDescription("An asset named Gold already exists in this game.");
    await userEvent.click(screen.getByRole("button", { name: "Create asset" }));

    expect(onCreate).toHaveBeenCalledWith("gOLD");
    expect(name).toHaveValue("  gOLD  ");
    expect(name).toHaveAccessibleDescription("A record with this name already exists.");
  });

  it("treats a case-only rename as the same asset and flags a second asset's name", async () => {
    const onRename = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(duplicate);
    render(
      <TooltipProvider>
        <CatalogList {...listProps} noun="asset" items={assets} onRename={onRename} />
      </TooltipProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Edit Gold" }));
    const ownName = screen.getByRole("textbox", { name: "Rename asset" });
    await userEvent.clear(ownName);
    await userEvent.type(ownName, "GOLD");

    expect(ownName).toHaveAttribute("aria-invalid", "false");
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(onRename).toHaveBeenCalledWith("x1", "GOLD");
    expect(await screen.findByRole("button", { name: "Edit Gold" })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Edit Shield" }));
    const otherName = screen.getByRole("textbox", { name: "Rename asset" });
    await userEvent.clear(otherName);
    await userEvent.type(otherName, " gold ");

    expect(otherName).toHaveAccessibleDescription("An asset named Gold already exists in this game.");
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(otherName).toHaveAccessibleDescription("A record with this name already exists.");
  });

  it.each([
    ["server", "Rename server", "A server named Gold already exists in this game."],
    ["category", "Rename category", "A category named Gold already exists in this game."],
  ] as const)("flags a %s name used in another letter case on the field", async (noun, label, message) => {
    const onRename = vi.fn().mockRejectedValue(duplicate);
    render(
      <TooltipProvider>
        <CatalogList {...listProps} noun={noun} items={assets} onRename={onRename} />
      </TooltipProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Edit Shield" }));
    const name = screen.getByRole("textbox", { name: label });
    await userEvent.clear(name);
    await userEvent.type(name, "gold");

    expect(name).toHaveAccessibleDescription(message);
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(name).toHaveAccessibleDescription("A record with this name already exists.");
  });
});
