import { describe, expect, it } from "vitest";

import { formatPhone, phoneDefaultCountry } from "../phone";

describe("formatPhone", () => {
  it("formats BR and US numbers nationally", () => {
    expect(formatPhone("+5511999990000")).toBe("(11) 99999-0000");
    expect(formatPhone("+12015550123")).toBe("(201) 555-0123");
  });

  it("formats another country internationally", () => {
    expect(formatPhone("+442071838750")).toBe("+44 20 7183 8750");
  });

  it("leaves unparseable values unchanged", () => {
    expect(formatPhone("12345")).toBe("12345");
    expect(formatPhone("not a phone")).toBe("not a phone");
  });
});

describe("phoneDefaultCountry", () => {
  it("follows the locale", () => {
    expect(phoneDefaultCountry("pt-BR")).toBe("BR");
    expect(phoneDefaultCountry("en-US")).toBe("US");
  });
});
