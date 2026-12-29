import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { DeleteAccountPage } from "@/features/auth/pages/delete-account";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/shared/api/client", async (original) => ({
  ...(await original<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const INVALID_LINK = "This link is no longer valid. Ask for a new one in Account, Data.";

function renderPage(token?: string) {
  const handlers = { onDeleted: vi.fn(), onOpenNaji: vi.fn() };

  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeleteAccountPage token={token} email="jane@mail.com" {...handlers} />
      <Toaster />
    </QueryClientProvider>,
  );

  return handlers;
}

const deleteButton = () => screen.getByRole("button", { name: "Delete my account" });
const keepButton = () => screen.getByRole("button", { name: "Keep my account" });

describe("DeleteAccountPage", () => {
  beforeEach(() => {
    fetcher.mockReset();
  });

  it("says what is lost and deletes nothing on its own", () => {
    renderPage("a-token");

    expect(screen.getByRole("heading", { name: "Delete your account" })).toBeInTheDocument();
    expect(screen.getByText(/deletes the account jane@mail\.com: games, transactions/)).toBeInTheDocument();
    expect(screen.getByText("permanently").tagName).toBe("STRONG");
    expect(keepButton()).toHaveFocus();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("opens Naji when the person keeps the account", async () => {
    const { onOpenNaji } = renderPage("a-token");

    await userEvent.click(keepButton());

    expect(onOpenNaji).toHaveBeenCalledOnce();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("deletes with the token of the link and locks both buttons until it leaves", async () => {
    let finish: () => void = () => undefined;

    fetcher.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve(undefined);
      }),
    );

    const { onDeleted } = renderPage("a-token");

    await userEvent.click(deleteButton());

    expect(deleteButton()).toBeDisabled();
    expect(keepButton()).toBeDisabled();
    expect(fetcher).toHaveBeenCalledWith("/api/me/delete", { method: "POST", body: '{"token":"a-token"}' });
    expect(onDeleted).not.toHaveBeenCalled();

    finish();

    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
    expect(deleteButton()).toBeDisabled();
  });

  it("shows the invalid link without asking the server when there is no token", async () => {
    const { onOpenNaji } = renderPage();

    expect(screen.getByText(INVALID_LINK)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete my account" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Open Naji" }));

    expect(onOpenNaji).toHaveBeenCalledOnce();
  });

  it("shows the invalid link when the server refuses the token", async () => {
    fetcher.mockRejectedValue(new ApiRequestError(422, { code: "INVALID_DELETION_LINK", message: "Invalid" }));

    const { onDeleted } = renderPage("used");

    await userEvent.click(deleteButton());

    expect(await screen.findByText(INVALID_LINK)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open Naji" })).toHaveFocus();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it.each([
    [new ApiRequestError(409, { code: "CONFLICT", message: "Conflict" }), /^Account not deleted: /],
    [new TypeError("Failed to fetch"), "Account not deleted: Could not reach the server. Try again."],
  ])("toasts %s and stays usable", async (error, message) => {
    fetcher.mockRejectedValue(error);

    const { onDeleted } = renderPage("a-token");

    await userEvent.click(deleteButton());

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(deleteButton()).toBeEnabled();
    expect(keepButton()).toBeEnabled();
    expect(onDeleted).not.toHaveBeenCalled();

    fetcher.mockResolvedValue(undefined);
    await userEvent.click(deleteButton());

    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByText(message)).not.toBeInTheDocument());
  });
});
