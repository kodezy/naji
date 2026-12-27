import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithLocale } from "../../../../test/render";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

describe("Toaster", () => {
  it("styles errors with the destructive tokens and no close button", async () => {
    const { container } = render(<Toaster />);

    act(() => {
      notifyError("Category not deleted");
    });

    const toast = (await screen.findByText("Category not deleted")).closest("[data-sonner-toast]");
    const list = container.ownerDocument.querySelector("[data-sonner-toaster]") as HTMLElement;

    expect(toast).toHaveAttribute("data-type", "error");
    expect(toast).toHaveAttribute("data-rich-colors", "true");
    expect(list.style.getPropertyValue("--error-border")).toBe("var(--destructive)");
    expect(list.style.getPropertyValue("--error-text")).toBe("var(--destructive)");
    expect(toast?.querySelector("[data-close-button]")).toBeNull();
  });

  it("names the notification area in the selected language", () => {
    renderWithLocale(<Toaster />, "pt-BR");

    expect(screen.getByRole("region", { name: /^Notificações/ })).toBeInTheDocument();
  });

  it("keeps successes neutral", async () => {
    render(<Toaster />);

    act(() => {
      notifySuccess("Customer created");
    });

    const toast = (await screen.findByText("Customer created")).closest("[data-sonner-toast]");

    const list = toast?.closest("[data-sonner-toaster]") as HTMLElement;

    expect(toast).toHaveAttribute("data-type", "success");
    expect(list.style.getPropertyValue("--success-bg")).toBe("var(--popover)");
    expect(list.style.getPropertyValue("--success-text")).toBe("var(--popover-foreground)");
  });

  it("keeps a toast action usable over an open dialog, without closing it", async () => {
    const onAction = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <>
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent>
            <DialogTitle>New transaction</DialogTitle>
            <DialogDescription>Fill in the form</DialogDescription>
          </DialogContent>
        </Dialog>
        <Toaster />
      </>,
    );
    act(() => {
      notifySuccess("Ready", {
        action: (
          <button type="button" onClick={onAction}>
            Download
          </button>
        ),
      });
    });

    await userEvent.click(await screen.findByText("Download"));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
