import { describe, expect, it } from "vitest";

import { changePasswordSchema, signInSchema, signUpSchema } from "./auth.js";

describe("auth schemas", () => {
  it("trims and lowercases the email", () => {
    expect(signUpSchema.parse({ email: "  User@Mail.com ", password: "12345678" }).email).toBe("user@mail.com");
  });

  it("rejects an invalid email", () => {
    expect(signInSchema.safeParse({ email: "not-an-email", password: "12345678" }).success).toBe(false);
  });

  it.each([7, 129])("rejects a password of %i characters", (length) => {
    expect(signUpSchema.safeParse({ email: "a@b.com", password: "x".repeat(length) }).success).toBe(false);
  });

  it("accepts passwords of 8 and 128 characters", () => {
    expect(signInSchema.safeParse({ email: "a@b.com", password: "x".repeat(8) }).success).toBe(true);
    expect(signInSchema.safeParse({ email: "a@b.com", password: "x".repeat(128) }).success).toBe(true);
  });

  it("requires a valid new password on change", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "12345678", newPassword: "short" }).success).toBe(false);
  });
});
