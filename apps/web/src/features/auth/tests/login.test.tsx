import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginPage } from "../pages/login";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/shared/auth/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/shared/auth/client", () => ({
  authClient: { signIn: { email: vi.fn(), social: vi.fn() }, sendVerificationEmail: vi.fn() },
}));

const signIn = vi.mocked(authClient.signIn.email);
const signInSocial = vi.mocked(authClient.signIn.social);
const sendVerificationEmail = vi.mocked(authClient.sendVerificationEmail);

describe("LoginPage", () => {
  beforeEach(() => {
    signIn.mockReset();
    signInSocial.mockReset();
    sendVerificationEmail.mockReset();
  });

  it("links the brand mark to the landing page", () => {
    render(<LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />);

    expect(screen.getByRole("link", { name: "Naji" }).getAttribute("href")).toBe("/");
  });

  it("passes the authorization url of a pending request to onSignedIn", async () => {
    signIn.mockResolvedValue({ data: { redirect: true, url: "/connect?sig=1" }, error: null } as never);
    const onSignedIn = vi.fn();
    render(<LoginPage redirectTo="/" onSignedIn={onSignedIn} onConfirmationSent={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(onSignedIn).toHaveBeenCalledWith("/connect?sig=1"));
  });

  it("calls onSignedIn without a url when there is no pending request", async () => {
    signIn.mockResolvedValue({ data: { redirect: false, token: "t" }, error: null } as never);
    const onSignedIn = vi.fn();
    render(<LoginPage redirectTo="/" onSignedIn={onSignedIn} onConfirmationSent={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(onSignedIn).toHaveBeenCalledWith(undefined));
  });

  it("shows field errors and does not sign in on an empty submit", async () => {
    render(
      <>
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findAllByRole("alert")).not.toHaveLength(0);
    expect(signIn).not.toHaveBeenCalled();
  });

  it("signs in with a trimmed, lowercased email", async () => {
    signIn.mockResolvedValue({ data: {}, error: null } as never);
    const onSignedIn = vi.fn();
    render(
      <>
        <LoginPage redirectTo="/" onSignedIn={onSignedIn} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "  Player@Mail.com ");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(onSignedIn).toHaveBeenCalled());
    expect(signIn).toHaveBeenCalledWith({ email: "player@mail.com", password: "correct-horse-battery" });
  });

  it("toasts a failed sign-in and puts the focus back on the email", async () => {
    signIn.mockResolvedValue({ data: null, error: { message: "Invalid email or password" } } as never);
    render(
      <>
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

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
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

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
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByLabelText("Email")).toBeDisabled();
    expect(screen.getByLabelText("Password")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Show password" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Log in" })).toBeDisabled();

    finish({ data: {}, error: null });
  });

  it.each([
    ["Google", "google"],
    ["Discord", "discord"],
  ] as const)("starts the %s sign-in and returns to the requested page", async (name, provider) => {
    signInSocial.mockResolvedValue({ data: {}, error: null } as never);
    render(
      <>
        <LoginPage redirectTo="/inventory" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: `Continue with ${name}` }));

    expect(signInSocial).toHaveBeenCalledWith({ provider, callbackURL: "/inventory", errorCallbackURL: "/login" });
  });

  it("toasts a failed provider sign-in and enables the buttons again", async () => {
    signInSocial.mockResolvedValue({ data: null, error: { message: "Provider unavailable" } } as never);
    render(
      <>
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(await screen.findByText("Provider unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Continue with Discord" })).toBeEnabled();
  });

  it("keeps the pending connection request when returning from the provider with an error", async () => {
    signInSocial.mockResolvedValue({ data: {}, error: null } as never);
    const request = "client_id=assistant&ba_param=client_id&sig=signature";
    const originalUrl = window.location.href;
    window.history.replaceState(null, "", `/login?${request}&error=access_denied&error_description=Denied`);

    try {
      render(<LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />);

      await userEvent.click(screen.getByRole("button", { name: "Continue with Discord" }));

      expect(signInSocial).toHaveBeenCalledWith({
        provider: "discord",
        callbackURL: "/",
        errorCallbackURL: `/login?${request}`,
      });
    } finally {
      window.history.replaceState(null, "", originalUrl);
    }
  });

  it("toasts an unreachable server and enables the buttons again", async () => {
    signInSocial.mockRejectedValue(new TypeError("Failed to fetch"));
    render(
      <>
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(await screen.findByText("Could not log in")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  });

  it("enables the provider buttons when the browser restores the page", async () => {
    signInSocial.mockResolvedValue({ data: {}, error: null } as never);
    render(<LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();

    fireEvent(window, new Event("pageshow"));

    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Continue with Discord" })).toBeEnabled();
  });

  it("explains a failed provider sign-in on return", () => {
    render(<LoginPage notice="socialFailed" redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />);

    expect(screen.getByText(/Could not log in with that account/)).toBeInTheDocument();
  });

  it("switches the sign-in copy when Brasil is chosen", async () => {
    render(
      <>
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />
        <Toaster />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Language" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Português (Brasil)" }));

    expect(screen.getByRole("menuitemradio", { name: "Português (Brasil)" })).toBeChecked();

    await userEvent.keyboard("{Escape}");

    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.getByText("Acesse seu estoque e transações.")).toBeInTheDocument();
  });

  async function submitUnverified(onConfirmationSent = vi.fn()) {
    signIn.mockResolvedValue({ data: null, error: { code: "EMAIL_NOT_VERIFIED", status: 403 } } as never);
    render(
      <>
        <LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={onConfirmationSent} />
        <Toaster />
      </>,
    );

    await userEvent.type(screen.getByLabelText("Email"), "Player@Mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
  }

  it("asks before sending when the email is not confirmed, and sends nothing yet", async () => {
    await submitUnverified();

    expect(await screen.findByRole("status")).toHaveTextContent("player@mail.com");
    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("sends the confirmation link after the person agrees", async () => {
    sendVerificationEmail.mockResolvedValue({ data: {}, error: null } as never);
    const onConfirmationSent = vi.fn();
    await submitUnverified(onConfirmationSent);

    await userEvent.click(await screen.findByRole("button", { name: "Send link" }));

    await waitFor(() => expect(onConfirmationSent).toHaveBeenCalledWith("player@mail.com"));
    expect(sendVerificationEmail).toHaveBeenCalledWith({ email: "player@mail.com" });
  });

  it("keeps the prompt and toasts when sending the confirmation fails", async () => {
    sendVerificationEmail.mockResolvedValue({ data: null, error: { status: 500 } } as never);
    const onConfirmationSent = vi.fn();
    await submitUnverified(onConfirmationSent);

    await userEvent.click(await screen.findByRole("button", { name: "Send link" }));

    expect(await screen.findByText("Could not send the email")).toBeInTheDocument();
    expect(onConfirmationSent).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("links to the password reset", () => {
    render(<LoginPage redirectTo="/" onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />);

    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
  });

  it.each([
    ["invalidLink", "This link is invalid or has expired. Log in to request a new one."],
    ["passwordUpdated", "Password updated. Log in with your new password."],
    ["accountDeleted", "Your account was deleted."],
    ["emailNotVerified", "Your email isn't confirmed yet. We sent a link to confirm it; open it to log in."],
  ] as const)("explains the %s notice in the card description", (notice, text) => {
    render(<LoginPage redirectTo="/" notice={notice} onSignedIn={vi.fn()} onConfirmationSent={vi.fn()} />);

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText("Access your stock and trades.")).not.toBeInTheDocument();
  });
});
