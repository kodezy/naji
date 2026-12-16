import { describe, expect, it } from "vitest";

import { authClientErrorMessage } from "@/shared/auth/error-message";
import { setLocale } from "@/shared/i18n/store";

describe("authClientErrorMessage", () => {
  it("translates a known code in both languages", () => {
    setLocale("en-US");
    expect(authClientErrorMessage({ code: "INVALID_EMAIL_OR_PASSWORD", message: "server" }, "fallback")).toBe(
      "Email or password is wrong.",
    );

    setLocale("pt-BR");
    expect(authClientErrorMessage({ code: "INVALID_EMAIL_OR_PASSWORD", message: "server" }, "fallback")).toBe(
      "E-mail ou senha incorretos.",
    );
  });

  it("maps HTTP 429 to the auth rate-limit copy", () => {
    expect(authClientErrorMessage({ status: 429, message: "Too many requests" }, "fallback")).toBe(
      "Too many attempts. Wait a minute and try again.",
    );
  });

  it("shows the server message for an unknown code", () => {
    expect(authClientErrorMessage({ code: "WEIRD_CODE", message: "from the server" }, "fallback")).toBe(
      "from the server",
    );
  });
});
