import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";

function Harness({ dirty = false, submitting = false }: { dirty?: boolean; submitting?: boolean }) {
  const [open, setOpen] = useState(true);

  return (
    <FormDialog open={open} dirty={dirty} title="New thing" description="Make a thing." onOpenChange={setOpen}>
      <form onSubmit={(event) => event.preventDefault()}>
        <FormDialogBody>
          <input aria-label="Name" />
        </FormDialogBody>
        <FormDialogFooter submitLabel="Create thing" submitting={submitting} />
      </form>
    </FormDialog>
  );
}

describe("FormDialog", () => {
  it("shows the title, a visible description, and Cancel then the primary", () => {
    render(<Harness />);

    const dialog = screen.getByRole("dialog", { name: "New thing" });
    const buttons = screen.getAllByRole("button").map((button) => button.textContent);

    expect(dialog).toHaveAccessibleDescription("Make a thing.");
    expect(buttons.indexOf("Cancel")).toBeLessThan(buttons.indexOf("Create thing"));
  });

  it("keeps an sr-only description on the dialog", () => {
    render(
      <FormDialog open title="New thing" description="Enter a name." hideDescription onOpenChange={vi.fn()}>
        <form>
          <FormDialogFooter submitLabel="Create thing" />
        </form>
      </FormDialog>,
    );

    expect(screen.getByRole("dialog", { name: "New thing" })).toHaveAccessibleDescription("Enter a name.");
    expect(screen.getByText("Enter a name.")).toHaveClass("sr-only");
  });

  it("closes a clean form without asking to discard", async () => {
    render(<Harness />);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it.each([
    ["Cancel", () => userEvent.click(screen.getByRole("button", { name: "Cancel" }))],
    ["Close", () => userEvent.click(screen.getByRole("button", { name: "Close" }))],
    ["Escape", () => userEvent.keyboard("{Escape}")],
  ])("asks before discarding a dirty form with %s", async (_, close) => {
    render(<Harness dirty />);

    await close();

    expect(await screen.findByRole("alertdialog", { name: "Discard changes?" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));

    expect(screen.getByRole("dialog", { name: "New thing" })).toBeInTheDocument();

    await close();
    await userEvent.click(await screen.findByRole("button", { name: "Discard" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("disables the primary and shows a spinner while submitting", () => {
    render(<Harness submitting />);

    const primary = screen.getByRole("button", { name: "Create thing" });

    expect(primary).toBeDisabled();
    expect(primary.querySelector(".animate-spin")).not.toBeNull();
  });

  it("does not submit twice while pending", async () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());

    render(
      <FormDialog open dirty={false} title="T" description="D" onOpenChange={vi.fn()}>
        <form onSubmit={onSubmit}>
          <FormDialogFooter submitLabel="Go" submitting />
        </form>
      </FormDialog>,
    );

    await userEvent.dblClick(screen.getByRole("button", { name: "Go" }));

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
