import { describe, expect, it } from "vitest";

import {
  changePasswordSchema,
  displayName,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  updateProfileNameSchema,
} from "../auth.js";

describe("auth schemas", () => {
  it("trims and lowercases the email", () => {
    expect(
      signUpSchema.parse({
        email: "  User@Mail.com ",
        password: "12345678",
        firstName: "Jane",
        lastName: "Doe",
      }).email,
    ).toBe("user@mail.com");
  });

  it("rejects an invalid email", () => {
    expect(signInSchema.safeParse({ email: "not-an-email", password: "12345678" }).success).toBe(false);
  });

  it.each(["user@", "@domain.com", "a@@b.com", "a@b", "   "])("rejects malformed email %s", (email) => {
    expect(signInSchema.safeParse({ email, password: "12345678" }).success).toBe(false);
  });

  it("accepts a practical address with subdomain and plus tag", () => {
    expect(signInSchema.safeParse({ email: "user+tag@mail.example.com", password: "12345678" }).success).toBe(true);
  });

  it.each([7, 129])("rejects a password of %i characters", (length) => {
    expect(
      signUpSchema.safeParse({
        email: "a@b.com",
        password: "x".repeat(length),
        firstName: "Jane",
        lastName: "Doe",
      }).success,
    ).toBe(false);
  });

  it("accepts passwords of 8 and 128 characters", () => {
    expect(signInSchema.safeParse({ email: "a@b.com", password: "x".repeat(8) }).success).toBe(true);
    expect(signInSchema.safeParse({ email: "a@b.com", password: "x".repeat(128) }).success).toBe(true);
  });

  it("requires first and last name on sign-up", () => {
    expect(
      signUpSchema.safeParse({ email: "a@b.com", password: "12345678", firstName: "Jane", lastName: "" }).success,
    ).toBe(false);
  });

  it("accepts a profile without a last name", () => {
    expect(updateProfileNameSchema.safeParse({ firstName: "kodezy", lastName: "" }).success).toBe(true);
    expect(updateProfileNameSchema.safeParse({ firstName: "", lastName: "Souza" }).success).toBe(false);
  });

  it.each([
    ["Jonathan", "Viebrantz", "Jonathan Viebrantz"],
    ["kodezy", "", "kodezy"],
  ])("joins %j and %j for storage", (firstName, lastName, stored) => {
    expect(displayName(firstName, lastName)).toBe(stored);
  });

  it("requires a valid new password on change", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "12345678", newPassword: "short" }).success).toBe(false);
  });

  it("trims and lowercases the email to reset", () => {
    expect(forgotPasswordSchema.parse({ email: "  User@Mail.com " }).email).toBe("user@mail.com");
    expect(forgotPasswordSchema.safeParse({ email: "user@" }).success).toBe(false);
  });

  it("accepts a new password that matches its confirmation", () => {
    expect(resetPasswordSchema.safeParse({ newPassword: "12345678", confirmPassword: "12345678" }).success).toBe(true);
  });

  it.each([7, 129])("rejects a new password of %i characters", (length) => {
    const password = "x".repeat(length);

    expect(resetPasswordSchema.safeParse({ newPassword: password, confirmPassword: password }).success).toBe(false);
  });

  it("flags a confirmation that does not match on its own field", () => {
    const result = resetPasswordSchema.safeParse({ newPassword: "12345678", confirmPassword: "87654321" });

    expect(result.error?.issues).toMatchObject([{ path: ["confirmPassword"], message: "passwordsMismatch" }]);
  });
});
