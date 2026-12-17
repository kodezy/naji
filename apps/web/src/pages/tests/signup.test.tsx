import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignUpPage } from "../signup";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/shared/auth/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/shared/auth/client", () => ({
  authClient: { signUp: { email: vi.fn() } },
}));

const signUp = vi.mocked(authClient.signUp.email);

describe("SignUpPage", () => {
  beforeEach(() => {
    signUp.mockReset();
  });

  it("stays quiet on blur and shows the email error after submitting", async () => {
    render(
      <>
        <SignUpPage onSignedUp={vi.fn()} />
        <Toaster />
      </>,
    );

    const email = screen.getByLabelText("Email");
    await userEvent.type(email, "not-valid");
    await userEvent.tab();

    expect(screen.queryByText("Enter a valid email address")).not.toBeInTheDocument();
    expect(email).not.toHaveAttribute("aria-invalid", "true");

    await userEvent.click(screen.getByRole("button", { name: /create account|sign up/i }));

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("sends the joined name with a trimmed email", async () => {
    signUp.mockResolvedValue({ data: {}, error: null } as never);
    const onSignedUp = vi.fn();
    render(
      <>
        <SignUpPage onSignedUp={onSignedUp} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("First name"), "Jonathan");
    await userEvent.type(screen.getByLabelText("Last name"), "Viebrantz");
    await userEvent.type(screen.getByLabelText("Email"), "Jane.Doe@Mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.type(screen.getByLabelText("Confirm password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(onSignedUp).toHaveBeenCalled());
    expect(signUp).toHaveBeenCalledWith({
      email: "jane.doe@mail.com",
      password: "correct-horse-battery",
      name: "Jonathan Viebrantz",
    });
  });

  it("does not create the account and shows the mismatch when the passwords differ", async () => {
    const onSignedUp = vi.fn();
    render(<SignUpPage onSignedUp={onSignedUp} />);

    await userEvent.type(screen.getByLabelText("First name"), "Jane");
    await userEvent.type(screen.getByLabelText("Last name"), "Doe");
    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.type(screen.getByLabelText("Confirm password"), "correct-horse-batery");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Confirm password")).toHaveFocus();
    expect(signUp).not.toHaveBeenCalled();
    expect(onSignedUp).not.toHaveBeenCalled();
  });

  it("toasts a duplicate email, stays on the page, and focuses the email", async () => {
    signUp.mockResolvedValue({
      data: null,
      error: { code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", message: "User already exists. Use another email." },
    } as never);
    const onSignedUp = vi.fn();
    render(
      <>
        <SignUpPage onSignedUp={onSignedUp} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("First name"), "Jane");
    await userEvent.type(screen.getByLabelText("Last name"), "Doe");
    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.type(screen.getByLabelText("Confirm password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      (await screen.findByText("An account with this email already exists. Use another email.")).closest(
        "[data-sonner-toast]",
      ),
    ).toHaveAttribute("data-type", "error");
    expect(onSignedUp).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
  });

  it("shows the auth rate-limit copy on 429", async () => {
    signUp.mockResolvedValue({
      data: null,
      error: { status: 429, message: "Too many requests. Please try again later." },
    } as never);
    render(
      <>
        <SignUpPage onSignedUp={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("First name"), "Jane");
    await userEvent.type(screen.getByLabelText("Last name"), "Doe");
    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.type(screen.getByLabelText("Confirm password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Too many attempts. Wait a minute and try again.")).toBeInTheDocument();
    expect(screen.queryByText("Too many requests. Please try again later.")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps the create screen and disables the form while the request is in flight", async () => {
    let finish: (value: { data: object; error: null }) => void = () => undefined;
    signUp.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <>
        <SignUpPage onSignedUp={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("First name"), "Jane");
    await userEvent.type(screen.getByLabelText("Last name"), "Doe");
    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.type(screen.getByLabelText("Confirm password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByText("Create your account")).toBeInTheDocument();
    expect(screen.getByLabelText("First name")).toBeDisabled();
    expect(screen.getByLabelText("Last name")).toBeDisabled();
    expect(screen.getByLabelText("Email")).toBeDisabled();
    expect(screen.getByLabelText("Password")).toBeDisabled();
    expect(screen.getByLabelText("Confirm password")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Show password" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();

    finish({ data: {}, error: null });
  });
});
