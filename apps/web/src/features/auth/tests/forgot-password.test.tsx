import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForgotPasswordPage } from "../pages/forgot-password";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/shared/auth/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/shared/auth/client", () => ({
  authClient: { requestPasswordReset: vi.fn() },
}));

const request = vi.mocked(authClient.requestPasswordReset);

describe("ForgotPasswordPage", () => {
  beforeEach(() => {
    request.mockReset();
  });

  async function submit(email: string) {
    render(
      <>
        <ForgotPasswordPage />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), email);
    await userEvent.click(screen.getByRole("button", { name: "Send link" }));
  }

  it("asks for a valid email before sending", async () => {
    await submit("not-an-email");

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it("requests the reset with a trimmed, lowercased email and shows the neutral confirmation", async () => {
    request.mockResolvedValue({ data: { status: true }, error: null } as never);

    await submit("  Player@Mail.com ");

    expect(request).toHaveBeenCalledWith({ email: "player@mail.com" });
    const address = await screen.findByText("player@mail.com");

    expect(address.tagName).toBe("STRONG");
    expect(address.parentElement).toHaveTextContent(
      "If an account exists for player@mail.com, we sent a link to reset the password.",
    );
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to log in" })).toHaveAttribute("href", "/login");
  });

  it("toasts a rejected request and keeps the form", async () => {
    request.mockResolvedValue({ data: null, error: { status: 429, message: "Too many requests" } } as never);

    await submit("player@mail.com");

    expect(await screen.findByText("Too many attempts. Wait a minute and try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});
