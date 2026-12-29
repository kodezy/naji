import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ResetPasswordPage } from "../pages/reset-password";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/shared/auth/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/shared/auth/client", () => ({
  authClient: { resetPassword: vi.fn() },
}));

const reset = vi.mocked(authClient.resetPassword);

describe("ResetPasswordPage", () => {
  beforeEach(() => {
    reset.mockReset();
  });

  async function submit(newPassword: string, confirmation = newPassword) {
    await userEvent.type(screen.getByLabelText("New password"), newPassword);
    await userEvent.type(screen.getByLabelText("Confirm password"), confirmation);
    await userEvent.click(screen.getByRole("button", { name: "Update password" }));
  }

  it("shows the invalid link and a way to request another when there is no token", () => {
    render(<ResetPasswordPage onReset={vi.fn()} />);

    expect(screen.getByText("Link invalid or expired")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("sets the new password with the token and then reports it", async () => {
    reset.mockResolvedValue({ data: { status: true }, error: null } as never);
    const onReset = vi.fn();
    render(<ResetPasswordPage token="abc" onReset={onReset} />);

    await submit("another-secret-phrase");

    await waitFor(() => expect(onReset).toHaveBeenCalled());
    expect(reset).toHaveBeenCalledWith({ newPassword: "another-secret-phrase", token: "abc" });
  });

  it("shows the field error and keeps the form when the confirmation differs", async () => {
    const onReset = vi.fn();
    render(<ResetPasswordPage token="abc" onReset={onReset} />);

    await submit("another-secret-phrase", "another-secret-phrasf");

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
    expect(onReset).not.toHaveBeenCalled();
  });

  it("shows the field error for a short password and does not spend the token", async () => {
    render(<ResetPasswordPage token="abc" onReset={vi.fn()} />);

    await submit("short");

    expect(await screen.findByText("Use 8 to 128 characters")).toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
  });

  it("replaces the form with the invalid link when the server refuses the token", async () => {
    reset.mockResolvedValue({ data: null, error: { code: "INVALID_TOKEN", status: 400 } } as never);
    const onReset = vi.fn();
    render(<ResetPasswordPage token="used" onReset={onReset} />);

    await submit("another-secret-phrase");

    expect(await screen.findByText("Link invalid or expired")).toBeInTheDocument();
    expect(onReset).not.toHaveBeenCalled();
  });

  it("toasts any other failure and keeps the form", async () => {
    reset.mockResolvedValue({ data: null, error: { status: 500, message: "Something broke" } } as never);
    render(
      <>
        <ResetPasswordPage token="abc" onReset={vi.fn()} />
        <Toaster />
      </>,
    );

    await submit("another-secret-phrase");

    expect(await screen.findByText("Something broke")).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
  });
});
