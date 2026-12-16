import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginPage } from "../login";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/shared/auth/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/shared/auth/client", () => ({
  authClient: { signIn: { email: vi.fn() } },
}));

const signIn = vi.mocked(authClient.signIn.email);

describe("LoginPage", () => {
  beforeEach(() => {
    signIn.mockReset();
  });

  it("shows field errors and does not sign in on an empty submit", async () => {
    render(
      <>
        <LoginPage onSignedIn={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findAllByRole("alert")).not.toHaveLength(0);
    expect(signIn).not.toHaveBeenCalled();
  });

  it("signs in with a trimmed, lowercased email", async () => {
    signIn.mockResolvedValue({ data: {}, error: null } as never);
    const onSignedIn = vi.fn();
    render(
      <>
        <LoginPage onSignedIn={onSignedIn} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "  Player@Mail.com ");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(onSignedIn).toHaveBeenCalled());
    expect(signIn).toHaveBeenCalledWith({ email: "player@mail.com", password: "correct-horse-battery" });
  });

  it("toasts a failed sign-in and puts the focus back on the email", async () => {
    signIn.mockResolvedValue({ data: null, error: { message: "Invalid email or password" } } as never);
    render(
      <>
        <LoginPage onSignedIn={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const toast = (await screen.findByText("Invalid email or password")).closest("[data-sonner-toast]");

    expect(toast).toHaveAttribute("data-type", "error");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
  });

  it("shows the auth rate-limit copy on 429", async () => {
    signIn.mockResolvedValue({
      data: null,
      error: { status: 429, message: "Too many requests. Please try again later." },
    } as never);
    render(
      <>
        <LoginPage onSignedIn={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Too many attempts. Wait a minute and try again.")).toBeInTheDocument();
    expect(screen.queryByText("Too many requests. Please try again later.")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("disables the form while signing in", async () => {
    let finish: (value: { data: object; error: null }) => void = () => undefined;
    signIn.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <>
        <LoginPage onSignedIn={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByLabelText("Email")).toBeDisabled();
    expect(screen.getByLabelText("Password")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Show password" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();

    finish({ data: {}, error: null });
  });

  it("switches the sign-in copy when Brasil is chosen", async () => {
    render(
      <>
        <LoginPage onSignedIn={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Language" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Português (Brasil)" }));

    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.getByText("Acesse seu estoque e transações.")).toBeInTheDocument();
  });
});
