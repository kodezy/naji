import { describe, expect, it } from "vitest";

import { apiErrorMessage } from "../api-error";
import { setLocale } from "../store";

describe("apiErrorMessage", () => {
  it("translates a known code in both languages", () => {
    setLocale("en-US");
    expect(apiErrorMessage("IN_USE", "server")).toBe(
      "This record is in use by transactions or other records, so it was kept.",
    );

    setLocale("pt-BR");
    expect(apiErrorMessage("IN_USE", "server")).toBe(
      "Este registro está em uso por transações ou outros registros, então foi mantido.",
    );
  });

  it.each(["UNKNOWN_ERROR", "UNAUTHORIZED", "INTERNAL_SERVER_ERROR", "RECORD_KIND_MISMATCH"])(
    "never shows the English server message for %s",
    (code) => {
      setLocale("pt-BR");

      expect(apiErrorMessage(code, "from the server")).not.toBe("from the server");
    },
  );

  it("shows the server message for an unknown code", () => {
    expect(apiErrorMessage("WEIRD_CODE", "from the server")).toBe("from the server");
  });
});
