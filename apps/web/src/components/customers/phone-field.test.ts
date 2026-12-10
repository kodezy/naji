import { describe, expect, it } from "vitest";

import { toPhoneInputValue } from "./phone-field";

describe("toPhoneInputValue", () => {
  it("keeps E.164", () => {
    expect(toPhoneInputValue("+5511999990000", "en-US")).toBe("+5511999990000");
    expect(toPhoneInputValue("+55 11 99999-0000", "pt-BR")).toBe("+5511999990000");
    expect(toPhoneInputValue("", "en-US")).toBe("");
    expect(toPhoneInputValue(null, "pt-BR")).toBe("");
  });

  it("parses a legacy national number with the locale country", () => {
    expect(toPhoneInputValue("11999990000", "pt-BR")).toBe("+5511999990000");
    expect(toPhoneInputValue("2015550123", "en-US")).toBe("+12015550123");
  });
});
