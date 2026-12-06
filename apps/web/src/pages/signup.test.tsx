import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignUpPage } from "./signup";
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

  it("sends the joined name with a trimmed email", async () => {
    signUp.mockResolvedValue({ data: {}, error: null } as never);
    const onSignedUp = vi.fn();
    render(<SignUpPage onSignedUp={onSignedUp} />);

    await userEvent.type(screen.getByLabelText("First name"), "Jonathan");
    await userEvent.type(screen.getByLabelText("Last name"), "Viebrantz");
    await userEvent.type(screen.getByLabelText("Email"), "Jane.Doe@Mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(onSignedUp).toHaveBeenCalled());
    expect(signUp).toHaveBeenCalledWith({
      email: "jane.doe@mail.com",
      password: "correct-horse-battery",
      name: "Jonathan Viebrantz",
    });
  });

  it("shows a duplicate-email error and stays on the page", async () => {
    signUp.mockResolvedValue({ data: null, error: { message: "User already exists" } } as never);
    const onSignedUp = vi.fn();
    render(<SignUpPage onSignedUp={onSignedUp} />);

    await userEvent.type(screen.getByLabelText("First name"), "Jane");
    await userEvent.type(screen.getByLabelText("Last name"), "Doe");
    await userEvent.type(screen.getByLabelText("Email"), "player@mail.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("User already exists")).toBeInTheDocument();
    expect(onSignedUp).not.toHaveBeenCalled();
  });
});
