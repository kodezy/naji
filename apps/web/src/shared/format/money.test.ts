import { describe, expect, it } from "vitest";

import { formatAxisMoney, formatMoney, formatSigned, maskMoneyInput, parseMoneyInput, sumMoney } from "./money";

const plain = (text: string) => text.replaceAll(" ", " ").replaceAll("\u00a0", " ");

describe("formatMoney", () => {
  it.each([
    ["pt-BR", "1234.56", "R$ 1.234,56"],
    ["en-US", "1234.56", "$1,234.56"],
    ["pt-BR", "0", "R$ 0,00"],
    ["en-US", "0", "$0.00"],
    ["pt-BR", "1000000", "R$ 1.000.000,00"],
    ["en-US", "1000000", "$1,000,000.00"],
    ["pt-BR", "2.345", "R$ 2,35"],
    ["en-US", "2.345", "$2.35"],
    ["pt-BR", "2.344", "R$ 2,34"],
    ["en-US", "2.344", "$2.34"],
  ] as const)("%s formats %s", (locale, value, expected) => {
    expect(plain(formatMoney(value, locale))).toBe(expected);
  });
});

describe("formatSigned", () => {
  it.each([
    ["pt-BR", "60.00", "+R$ 60,00", "profit"],
    ["en-US", "60.00", "+$60.00", "profit"],
    ["pt-BR", "-20.00", "−R$ 20,00", "loss"],
    ["en-US", "-20.00", "−$20.00", "loss"],
  ] as const)("%s signs %s", (locale, value, expected, tone) => {
    const result = formatSigned(value, locale);

    expect(plain(result.text)).toBe(expected);
    expect(result.tone).toBe(tone);
  });

  it.each(["0", "0.00", "-0.00", "0.004", "-0.004"] as const)("treats %s as neutral zero in both locales", (value) => {
    expect(plain(formatSigned(value, "pt-BR").text)).toBe("R$ 0,00");
    expect(formatSigned(value, "pt-BR").tone).toBe("neutral");
    expect(plain(formatSigned(value, "en-US").text)).toBe("$0.00");
    expect(formatSigned(value, "en-US").tone).toBe("neutral");
  });
});

describe("parseMoneyInput", () => {
  it.each([
    ["pt-BR", "1.234,56", "1234.56"],
    ["en-US", "1,234.56", "1234.56"],
    ["pt-BR", "1234.56", "1234.56"],
    ["en-US", "1234.56", "1234.56"],
    ["pt-BR", "1.234", "1234"],
    ["en-US", "1,234", "1234"],
    ["pt-BR", "1234,56", "1234.56"],
    ["pt-BR", "R$ 200,00", "200.00"],
    ["en-US", "$200.00", "200.00"],
    ["pt-BR", "  160 ", "160"],
    ["en-US", "  160 ", "160"],
  ] as const)("%s parses %s", (locale, text, expected) => {
    expect(parseMoneyInput(text, locale)).toBe(expected);
  });

  it("rejects a US thousandths-looking amount", () => {
    expect(parseMoneyInput("1.234", "en-US")).toBeNull();
  });

  it.each(["abc", "", "1,234,56", "12,345", "-5", "1..234"] as const)("rejects %j in Brazil", (text) => {
    expect(parseMoneyInput(text, "pt-BR")).toBeNull();
  });
});

describe("maskMoneyInput", () => {
  it("treats typed digits as cents in both locales", () => {
    expect(plain(maskMoneyInput("123456", "type", "pt-BR"))).toBe("R$ 1.234,56");
    expect(plain(maskMoneyInput("123456", "type", "en-US"))).toBe("$1,234.56");
  });

  it("masks a pasted whole number as the currency unit", () => {
    expect(plain(maskMoneyInput("50", "paste", "pt-BR"))).toBe("R$ 50,00");
    expect(plain(maskMoneyInput("50", "paste", "en-US"))).toBe("$50.00");
  });

  it("accepts pasted Brazilian and English amounts in each locale", () => {
    expect(plain(maskMoneyInput("R$ 1.234,56", "paste", "pt-BR"))).toBe("R$ 1.234,56");
    expect(plain(maskMoneyInput("1234.56", "paste", "pt-BR"))).toBe("R$ 1.234,56");
    expect(plain(maskMoneyInput("$1,234.56", "paste", "en-US"))).toBe("$1,234.56");
    expect(plain(maskMoneyInput("1234.56", "paste", "en-US"))).toBe("$1,234.56");
  });

  it("keeps an empty field empty", () => {
    expect(maskMoneyInput("", "type", "en-US")).toBe("");
    expect(maskMoneyInput("", "paste", "pt-BR")).toBe("");
  });
});

describe("formatAxisMoney", () => {
  it("drops the decimals in both locales", () => {
    expect(plain(formatAxisMoney(1234.56, "pt-BR"))).toBe("R$ 1.235");
    expect(plain(formatAxisMoney(1234.56, "en-US"))).toBe("$1,235");
    expect(plain(formatAxisMoney(0, "pt-BR"))).toBe("R$ 0");
    expect(plain(formatAxisMoney(0, "en-US"))).toBe("$0");
  });
});

describe("sumMoney", () => {
  it.each([
    [[], "0.00"],
    [["0.10", "0.20"], "0.30"],
    [["7311.23", "2724.29", "0.05"], "10035.57"],
    [["-20.00", "5.50"], "-14.50"],
    [["1.5"], "1.50"],
  ])("sums %j exactly", (values, expected) => {
    expect(sumMoney(values)).toBe(expected);
  });
});
