import { describe, expect, it } from "vitest";

import { formatAxisMoney, formatMoney, formatSigned, maskMoneyInput, parseMoneyInput, sumMoney } from "./money";

const plain = (text: string) => text.replaceAll(" ", " ");

describe("formatMoney", () => {
  it.each([
    ["1234.56", "R$ 1.234,56"],
    ["0", "R$ 0,00"],
    ["1000000", "R$ 1.000.000,00"],
    ["2.345", "R$ 2,35"],
    ["2.344", "R$ 2,34"],
  ])("formats %s", (value, expected) => {
    expect(plain(formatMoney(value))).toBe(expected);
  });
});

describe("formatSigned", () => {
  it("shows profit with a plus sign", () => {
    expect(formatSigned("60.00")).toEqual({ text: expect.stringMatching(/^\+R\$.60,00$/), tone: "profit" });
  });

  it("shows a loss with a true minus sign", () => {
    const { text, tone } = formatSigned("-20.00");

    expect(text.startsWith("−R$")).toBe(true);
    expect(plain(text)).toBe("−R$ 20,00");
    expect(tone).toBe("loss");
  });

  it.each(["0", "0.00", "-0.00", "0.004", "-0.004"])("treats %s as neutral zero", (value) => {
    const { text, tone } = formatSigned(value);

    expect(plain(text)).toBe("R$ 0,00");
    expect(tone).toBe("neutral");
  });
});

describe("parseMoneyInput", () => {
  it.each([
    ["1.234,56", "1234.56"],
    ["1234,56", "1234.56"],
    ["1.234", "1234"],
    ["0,5", "0.5"],
    ["R$ 200,00", "200.00"],
    ["R$ 1.234,56", "1234.56"],
    ["1234.56", "1234.56"],
    ["  160 ", "160"],
    ["1.234.567,89", "1234567.89"],
  ])("parses %s", (text, expected) => {
    expect(parseMoneyInput(text)).toBe(expected);
  });

  it.each(["abc", "", "1,234,56", "12,345", "-5", "1..234"])("rejects %j", (text) => {
    expect(parseMoneyInput(text)).toBeNull();
  });
});

describe("maskMoneyInput", () => {
  it("treats typed digits as cents", () => {
    expect(plain(maskMoneyInput("123456", "type"))).toBe("R$ 1.234,56");
  });

  it("masks a pasted whole number as reais", () => {
    expect(plain(maskMoneyInput("50", "paste"))).toBe("R$ 50,00");
  });

  it.each(["R$ 1.234,56", "1234,56", "1234.56"])("accepts pasted %s", (text) => {
    expect(plain(maskMoneyInput(text, "paste"))).toBe("R$ 1.234,56");
  });

  it("keeps an empty field empty", () => {
    expect(maskMoneyInput("", "type")).toBe("");
    expect(maskMoneyInput("", "paste")).toBe("");
  });
});

describe("formatAxisMoney", () => {
  it("drops the decimals", () => {
    expect(formatAxisMoney(1234.56).replaceAll(" ", " ")).toBe("R$ 1.235");
    expect(formatAxisMoney(0).replaceAll(" ", " ")).toBe("R$ 0");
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
