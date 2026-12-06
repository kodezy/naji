import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountDialog } from "@/components/account/account-dialog";
import { authClient } from "@/shared/auth/client";
import { fileToProfilePhoto } from "@/shared/auth/profile-photo";

vi.mock("@/shared/auth/client", () => ({
  authClient: { changePassword: vi.fn(), updateUser: vi.fn() },
}));

vi.mock("@/shared/auth/profile-photo", () => ({
  fileToProfilePhoto: vi.fn(),
}));

const changePassword = vi.mocked(authClient.changePassword);
const updateUser = vi.mocked(authClient.updateUser);
const toPhoto = vi.mocked(fileToProfilePhoto);

const user = { name: "Jonathan Viebrantz", email: "jonathan@mail.com", image: null as string | null };

function renderDialog(overrides: Partial<typeof user> = {}) {
  render(<AccountDialog open onOpenChange={vi.fn()} user={{ ...user, ...overrides }} />);
}

async function fillPasswords(current: string, next: string, confirm: string) {
  await userEvent.type(screen.getByLabelText("Current password"), current);
  await userEvent.type(screen.getByLabelText("New password"), next);
  await userEvent.type(screen.getByLabelText("Confirm new password"), confirm);
  await userEvent.click(screen.getByRole("button", { name: "Change password" }));
}

describe("AccountDialog", () => {
  beforeEach(() => {
    changePassword.mockReset();
    updateUser.mockReset();
    toPhoto.mockReset();
  });

  it("saves the joined name", async () => {
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    await userEvent.clear(screen.getByLabelText("First name"));
    await userEvent.type(screen.getByLabelText("First name"), "Ana");
    await userEvent.clear(screen.getByLabelText("Last name"));
    await userEvent.type(screen.getByLabelText("Last name"), "Souza");
    await userEvent.click(screen.getByRole("button", { name: "Save name" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ name: "Ana Souza" }));
  });

  it("saves a chosen photo", async () => {
    toPhoto.mockResolvedValue("data:image/jpeg;base64,abc");
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog();

    const file = new File(["fake"], "photo.png", { type: "image/png" });

    await userEvent.upload(screen.getByLabelText("Profile photo"), file);
    await userEvent.click(await screen.findByRole("button", { name: "Save photo" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ image: "data:image/jpeg;base64,abc" }));
  });

  it("removes the photo", async () => {
    updateUser.mockResolvedValue({ data: {}, error: null } as never);
    renderDialog({ image: "data:image/jpeg;base64,abc" });

    await userEvent.click(screen.getByRole("button", { name: "Remove photo" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ image: "" }));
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

  it("shows the error for a wrong current password", async () => {
    changePassword.mockResolvedValue({ data: null, error: { message: "Invalid password" } } as never);
    renderDialog();

    await fillPasswords("wrong-password-1", "new-horse-battery-1", "new-horse-battery-1");

    expect(await screen.findByText("Invalid password")).toBeInTheDocument();
  });

  it("does not submit when the confirmation differs", async () => {
    renderDialog();

    await fillPasswords("correct-horse-battery", "new-horse-battery-1", "different-horse-1");

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });
});
