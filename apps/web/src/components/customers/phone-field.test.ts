import { describe, expect, it } from "vitest";

import { toPhoneInputValue } from "./phone-field";

describe("toPhoneInputValue", () => {
  it("keeps E.164 and parses a Brazilian national number", () => {
    expect(toPhoneInputValue("+5511999990000")).toBe("+5511999990000");
    expect(toPhoneInputValue("+55 11 99999-0000")).toBe("+5511999990000");
    expect(toPhoneInputValue("")).toBe("");
    expect(toPhoneInputValue(null)).toBe("");
  });
});
