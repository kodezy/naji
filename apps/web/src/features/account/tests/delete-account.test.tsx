import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { DeleteAccount } from "@/features/account/components/delete-account";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (original) => ({
  ...(await original<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

function renderSection() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeleteAccount email="jane@mail.com" />
      <Toaster />
    </QueryClientProvider>,
  );
}

describe("DeleteAccount", () => {
  beforeEach(() => {
    fetcher.mockReset();
  });

  it("asks first, with the focus on the safe choice", async () => {
    renderSection();

    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));

    expect(screen.getByRole("alertdialog", { name: "Delete your Naji account?" })).toHaveAccessibleDescription(
      /We will send a link to jane@mail\.com to confirm\./,
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(fetcher).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByRole("button", { name: "Delete account" })).toHaveFocus();
  });

  it("sends the link in the language of the interface and closes the dialog", async () => {
    setLocale("pt-BR");
    fetcher.mockResolvedValue(undefined);
    renderSection();

    await userEvent.click(screen.getByRole("button", { name: "Excluir conta" }));
    await userEvent.click(screen.getByRole("button", { name: "Enviar link" }));

    expect(await screen.findByText("Enviamos um link para jane@mail.com.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(fetcher).toHaveBeenCalledWith(
      "/api/me/deletion-request",
      expect.objectContaining({ method: "POST", headers: { "x-naji-locale": "pt-BR" } }),
    );
  });

  it("keeps the dialog open and says why when the link is not sent", async () => {
    fetcher.mockRejectedValue(new ApiRequestError(429, { code: "RATE_LIMITED", message: "Too many requests" }));
    renderSection();

    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await userEvent.click(screen.getByRole("button", { name: "Send link" }));

    expect(await screen.findByText(/^Link not sent: Too many requests/)).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send link" })).toBeEnabled();
  });
});
