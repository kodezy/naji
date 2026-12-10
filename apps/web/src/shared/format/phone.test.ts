import { describe, expect, it } from "vitest";

import { formatPhone, phoneDefaultCountry } from "./phone";

describe("formatPhone", () => {
  it.each(["pt-BR", "en-US"] as const)("formats BR and US numbers nationally in %s", (locale) => {
    expect(formatPhone("+5511999990000", locale)).toBe("(11) 99999-0000");
    expect(formatPhone("+12015550123", locale)).toBe("(201) 555-0123");
  });

  it("formats another country internationally in both locales", () => {
    expect(formatPhone("+442071838750", "pt-BR")).toBe("+44 20 7183 8750");
    expect(formatPhone("+442071838750", "en-US")).toBe("+44 20 7183 8750");
  });

  it("reads a legacy number with the locale's country", () => {
    expect(formatPhone("11999990000", "pt-BR")).toBe("(11) 99999-0000");
    expect(formatPhone("2015550123", "en-US")).toBe("(201) 555-0123");
  });

  it("leaves unparseable values unchanged", () => {
    expect(formatPhone("12345", "en-US")).toBe("12345");
    expect(formatPhone("not a phone", "pt-BR")).toBe("not a phone");
  });
});

describe("phoneDefaultCountry", () => {
  it("follows the locale", () => {
    expect(phoneDefaultCountry("pt-BR")).toBe("BR");
    expect(phoneDefaultCountry("en-US")).toBe("US");
  });
});
