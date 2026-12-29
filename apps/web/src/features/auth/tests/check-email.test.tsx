import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CheckEmailPage } from "../pages/check-email";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/shared/auth/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/shared/auth/client", () => ({
  authClient: { sendVerificationEmail: vi.fn() },
}));

const send = vi.mocked(authClient.sendVerificationEmail);

describe("CheckEmailPage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    send.mockReset();
    send.mockResolvedValue({ data: { status: true }, error: null } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function advance(seconds: number) {
    act(() => {
      vi.advanceTimersByTime(seconds * 1000);
    });
  }

  it("names the address and links back to sign-in", () => {
    render(<CheckEmailPage email="player@mail.com" />);

    expect(screen.getByText(/player@mail\.com/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to log in" })).toHaveAttribute("href", "/login");
  });

  it("locks the resend for 60 seconds, then sends and locks again", async () => {
    render(
      <>
        <CheckEmailPage email="player@mail.com" />
        <Toaster />
      </>,
    );

    expect(screen.getByRole("button", { name: "Resend in 60s" })).toBeDisabled();

    advance(59);

    expect(screen.getByRole("button", { name: "Resend in 1s" })).toBeDisabled();

    advance(1);

    const resend = screen.getByRole("button", { name: "Resend email" });

    expect(resend).toBeEnabled();

    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(resend);

    expect(send).toHaveBeenCalledWith({ email: "player@mail.com" });
    expect(await screen.findByRole("button", { name: "Resend in 60s" })).toBeDisabled();
    expect(await screen.findByText("Email sent")).toBeInTheDocument();
  });

  it("toasts a failed resend and keeps the button available", async () => {
    send.mockResolvedValue({ data: null, error: { status: 429, message: "Too many requests" } } as never);
    render(
      <>
        <CheckEmailPage email="player@mail.com" />
        <Toaster />
      </>,
    );

    advance(60);
    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole("button", { name: "Resend email" }));

    expect(await screen.findByText("Too many attempts. Wait a minute and try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend email" })).toBeEnabled();
  });
});
