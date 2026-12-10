import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Globe } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { CatalogCreateDialog } from "@/components/catalog/catalog-create-dialog";
import { CatalogList } from "@/components/catalog/catalog-list";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";

describe("CatalogCreateDialog", () => {
  it("shows the create form when open", () => {
    render(<CatalogCreateDialog noun="world" open onOpenChange={vi.fn()} onCreate={vi.fn()} />);

    const dialog = screen.getByRole("dialog", { name: "New world" });

    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription("Enter a name.");
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
  });
});

const listProps = {
  noun: "world",
  items: [{ id: "w1", name: "Antica" }],
  loading: false,
  failed: false,
  creating: false,
  empty: { icon: Globe, title: "No worlds yet", text: "A server or realm." },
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

    await userEvent.click(screen.getByRole("button", { name: "New world" }));

    expect(onCreatingChange).toHaveBeenCalledWith(true);
  });

  it("has no add button inside the content when there are items", () => {
    render(
      <TooltipProvider>
        <CatalogList {...listProps} />
      </TooltipProvider>,
    );

    expect(screen.queryByRole("button", { name: /^(Add|New) world$/ })).not.toBeInTheDocument();
  });

  it("opens the create dialog inside tabs", async () => {
    render(
      <TooltipProvider>
        <Tabs value="worlds">
          <TabsList>
            <TabsTrigger value="worlds">Worlds</TabsTrigger>
          </TabsList>
          <TabsContent value="worlds">
            <CatalogList {...listProps} creating />
          </TabsContent>
        </Tabs>
      </TooltipProvider>,
    );

    const dialog = await screen.findByRole("dialog", { name: "New world" });

    expect(dialog).toHaveAccessibleDescription("Enter a name.");
    expect(dialog).not.toHaveTextContent("A server or realm.");
  });

  it("shows skeleton rows while loading and never the empty state", () => {
    const { container } = render(<CatalogList {...listProps} items={[]} loading />);

    expect(container.querySelector("[data-slot='catalog-loading']")).not.toBeNull();
    expect(screen.queryByText("No worlds yet")).not.toBeInTheDocument();
  });

  it("shows an error with Try again when the load fails", async () => {
    const onRetry = vi.fn();

    render(<CatalogList {...listProps} items={[]} failed onRetry={onRetry} />);

    expect(screen.queryByText("No worlds yet")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalled();
  });
});
