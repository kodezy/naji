import { describe, expect, it } from "vitest";

import { formatPhone } from "./phone";

describe("formatPhone", () => {
  it.each([
    ["+5521977770002", "(21) 97777-0002"],
    ["+552133334444", "(21) 3333-4444"],
    ["21977770002", "(21) 97777-0002"],
    ["+12133734253", "+1 213 373 4253"],
    ["12345", "12345"],
    ["not a phone", "not a phone"],
  ])("formats %s as %s", (input, expected) => {
    expect(formatPhone(input)).toBe(expected);
  });
});
