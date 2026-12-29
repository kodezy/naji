import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { AccountDialog } from "@/features/account/components/account-dialog";
import { fileToProfilePhoto } from "@/features/account/utils/profile-photo";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { authClient } from "@/shared/auth/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/auth/client", () => ({
  authClient: { changePassword: vi.fn(), listAccounts: vi.fn(), requestPasswordReset: vi.fn(), updateUser: vi.fn() },
}));

vi.mock("@/shared/api/client", async (original) => ({
  ...(await original<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@/features/account/utils/profile-photo", () => ({
  fileToProfilePhoto: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);
const changePassword = vi.mocked(authClient.changePassword);
const listAccounts = vi.mocked(authClient.listAccounts);
const requestPasswordReset = vi.mocked(authClient.requestPasswordReset);
const updateUser = vi.mocked(authClient.updateUser);
const toPhoto = vi.mocked(fileToProfilePhoto);

const user = { name: "Jonathan Viebrantz", email: "jonathan@mail.com", image: null as string | null };

const CONNECTIONS = ["Claude", "ChatGPT"].map((name) => ({
  id: name,
  name,
  level: "write",
  connectedAt: "2026-12-01T12:00:00.000Z",
}));

function renderDialog(overrides: Partial<typeof user> = {}, onOpenChange = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AccountDialog open onOpenChange={onOpenChange} user={{ ...user, ...overrides }} />
      <Toaster />
    </QueryClientProvider>,
  );

  return onOpenChange;
}

async function fillPasswords(current: string, next: string, confirm: string) {
  await userEvent.click(screen.getByRole("tab", { name: "Security" }));
  await userEvent.type(screen.getByLabelText("Current password"), current);
  await userEvent.type(screen.getByLabelText("New password"), next);
  await userEvent.type(screen.getByLabelText("Confirm new password"), confirm);
  await userEvent.click(screen.getByRole("button", { name: "Change password" }));
}

describe("AccountDialog", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockResolvedValue([]);
    changePassword.mockReset();
    listAccounts.mockReset();
    listAccounts.mockResolvedValue({ data: [{ providerId: "credential" }], error: null } as never);
    requestPasswordReset.mockReset();
    updateUser.mockReset();
    toPhoto.mockReset();
  });

  it("keeps Save changes disabled until something changes", async () => {
    renderDialog();

    const save = screen.getByRole("button", { name: "Save changes" });

    expect(save).toBeDisabled();

    await userEvent.type(screen.getByLabelText("First name"), "x");

    expect(save).toBeEnabled();
  });

  it("saves the joined name", async () => {
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    await userEvent.clear(screen.getByLabelText("First name"));
    await userEvent.type(screen.getByLabelText("First name"), "Ana");
    await userEvent.clear(screen.getByLabelText("Last name"));
    await userEvent.type(screen.getByLabelText("Last name"), "Souza");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ name: "Ana Souza" }));
  });

  it("saves a chosen photo and a new name in one call", async () => {
    toPhoto.mockResolvedValue("data:image/jpeg;base64,abc");
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    const file = new File(["fake"], "photo.png", { type: "image/png" });

    await userEvent.upload(screen.getByLabelText("Profile photo"), file);
    await userEvent.clear(screen.getByLabelText("First name"));
    await userEvent.type(screen.getByLabelText("First name"), "Ana");
    await userEvent.click(await screen.findByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledTimes(1));

    expect(updateUser).toHaveBeenCalledWith({ name: "Ana Viebrantz", image: "data:image/jpeg;base64,abc" });
  });

  it("saves only the photo when the name is untouched", async () => {
    toPhoto.mockResolvedValue("data:image/jpeg;base64,abc");
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    await userEvent.upload(
      screen.getByLabelText("Profile photo"),
      new File(["fake"], "photo.png", { type: "image/png" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ image: "data:image/jpeg;base64,abc" }));
  });

  it("saves the photo of a person whose provider gave no last name", async () => {
    toPhoto.mockResolvedValue("data:image/jpeg;base64,abc");
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog({ name: "kodezy" });

    await userEvent.upload(
      screen.getByLabelText("Profile photo"),
      new File(["fake"], "photo.png", { type: "image/png" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ image: "data:image/jpeg;base64,abc" }));
  });

  it("removes the photo on save", async () => {
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog({ image: "data:image/jpeg;base64,abc" });

    await userEvent.click(screen.getByRole("button", { name: "Remove photo" }));

    expect(updateUser).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Remove photo" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ image: "" }));
  });

  it("shows the API error and keeps the changes", async () => {
    updateUser.mockResolvedValue({ data: null, error: { message: "Could not save" } } as never);
    renderDialog();

    await userEvent.type(screen.getByLabelText("First name"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Profile not saved: Could not save")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });

  it("translates a known profile error code", async () => {
    updateUser.mockResolvedValue({
      data: null,
      error: { code: "INVALID_PROFILE", message: "Invalid name or photo" },
    } as never);
    renderDialog();

    await userEvent.type(screen.getByLabelText("First name"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Profile not saved: Check your name and photo and try again.")).toBeInTheDocument();
  });

  it("switches to Security and keeps one primary action per tab", async () => {
    renderDialog();

    expect(screen.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));

    expect(screen.getByRole("tab", { name: "Security" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("Current password")).toBeVisible();
    expect(screen.getByRole("button", { name: "Change password" })).toBeVisible();
  });

  it("changes the password and revokes the other sessions", async () => {
    changePassword.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "new-horse-battery-1");

    await waitFor(() => expect(changePassword).toHaveBeenCalled());

    expect(changePassword).toHaveBeenCalledWith({
      currentPassword: "correct-horse-battery",
      newPassword: "new-horse-battery-1",
      revokeOtherSessions: true,
    });
  });

  it("says nothing about apps when none is connected", async () => {
    renderDialog();

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));

    expect(screen.queryByRole("checkbox", { name: "Disconnect the apps too" })).not.toBeInTheDocument();
  });

  it("names the apps that keep access and leaves them connected by default", async () => {
    fetcher.mockResolvedValue(CONNECTIONS);
    changePassword.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    expect(await screen.findByText(/these apps keep their access: Claude, ChatGPT\./)).toBeInTheDocument();

    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "new-horse-battery-1");

    await waitFor(() => expect(screen.getByLabelText("Current password")).toHaveValue(""));

    expect(changePassword).toHaveBeenCalledTimes(1);
    expect(fetcher).not.toHaveBeenCalledWith("/api/connections", { method: "DELETE" });
  });

  it("disconnects the apps after the password changes when asked", async () => {
    fetcher.mockResolvedValue(CONNECTIONS);
    changePassword.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "Disconnect the apps too" }));
    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "new-horse-battery-1");

    expect(
      await screen.findByText("Password changed. Other sessions were logged out and the apps disconnected."),
    ).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith("/api/connections", { method: "DELETE" });
  });

  it("keeps the apps connected when the password is refused", async () => {
    fetcher.mockResolvedValue(CONNECTIONS);
    changePassword.mockResolvedValue({ data: null, error: { code: "INVALID_PASSWORD", message: "x" } } as never);
    renderDialog();

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "Disconnect the apps too" }));
    await fillPasswords("wrong-password-1", "new-horse-battery-1", "new-horse-battery-1");

    expect(await screen.findByText("The current password is wrong.")).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalledWith("/api/connections", { method: "DELETE" });
  });

  it("says the apps are still connected when disconnecting them fails", async () => {
    fetcher.mockImplementation(async (_path, init) => {
      if (init?.method === "DELETE") {
        throw new ApiRequestError(500, { code: "INTERNAL_ERROR", message: "Unexpected error" });
      }

      return CONNECTIONS;
    });
    changePassword.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "Disconnect the apps too" }));
    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "new-horse-battery-1");

    expect(await screen.findByText(/Password changed, but the apps are still connected/)).toBeInTheDocument();
  });

  it("shows the error for a wrong current password", async () => {
    changePassword.mockResolvedValue({
      data: null,
      error: { code: "INVALID_PASSWORD", message: "Invalid password" },
    } as never);
    renderDialog();

    await fillPasswords("wrong-password-1", "new-horse-battery-1", "new-horse-battery-1");

    expect(await screen.findByText("The current password is wrong.")).toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toHaveAccessibleDescription("The current password is wrong.");
    expect(screen.getByLabelText("Current password")).toHaveFocus();
  });

  it("toasts any other password failure", async () => {
    changePassword.mockResolvedValue({ data: null, error: { message: "Could not reach the server" } } as never);
    renderDialog();

    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "new-horse-battery-1");

    expect(await screen.findByText("Password not changed: Could not reach the server")).toBeInTheDocument();
  });

  it("emails a link to create a password when the person only signs in with a provider", async () => {
    listAccounts.mockResolvedValue({ data: [{ providerId: "discord" }], error: null } as never);
    requestPasswordReset.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));
    await userEvent.click(await screen.findByRole("button", { name: "Send link" }));

    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
    expect(requestPasswordReset).toHaveBeenCalledWith({ email: "jonathan@mail.com" });
    expect(await screen.findByText("We sent a link to jonathan@mail.com.")).toBeInTheDocument();
  });

  it("says the link was not sent when the server is unreachable", async () => {
    listAccounts.mockResolvedValue({ data: [{ providerId: "google" }], error: null } as never);
    requestPasswordReset.mockRejectedValue(new TypeError("Failed to fetch"));
    renderDialog();

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));
    await userEvent.click(await screen.findByRole("button", { name: "Send link" }));

    expect(await screen.findByText("Could not send the link")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send link" })).toBeEnabled();
  });

  it("closes at once when clean and asks before discarding typed changes", async () => {
    const onOpenChange = renderDialog();

    await userEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0] as HTMLElement);

    expect(onOpenChange).toHaveBeenCalledWith(false);

    onOpenChange.mockClear();
    await userEvent.type(screen.getByLabelText("First name"), "x");
    await userEvent.keyboard("{Escape}");

    expect(await screen.findByRole("alertdialog", { name: "Discard changes?" })).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("shows the auth rate-limit copy when changing password hits 429", async () => {
    changePassword.mockResolvedValue({
      data: null,
      error: { status: 429, message: "Too many requests. Please try again later." },
    } as never);
    renderDialog();

    await fillPasswords("wrong-password-1", "new-horse-battery-1", "new-horse-battery-1");

    expect(await screen.findByText("Too many attempts. Wait a minute and try again.")).toBeInTheDocument();
    expect(screen.queryByText("Too many requests. Please try again later.")).not.toBeInTheDocument();
  });

  it("does not submit when the confirmation differs", async () => {
    renderDialog();

    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "different-horse-1");

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("switches the account copy when Brasil is chosen", async () => {
    renderDialog();

    act(() => {
      setLocale("pt-BR");
    });

    expect(await screen.findByRole("tab", { name: "Perfil" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar alterações" })).toBeInTheDocument();
  });
});
