import { readFileSync } from "node:fs";
import path from "node:path";

const tokensCss = readFileSync(path.join(import.meta.dirname, "..", "tokens.css"), "utf8");

const requiredTokens = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "muted",
  "muted-foreground",
  "border",
  "input",
  "primary",
  "primary-foreground",
  "ring",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
  "destructive",
  "destructive-foreground",
  "profit",
  "loss",
  "chart-purchases",
  "chart-sales",
  "chart-cumulative",
  "chart-profit",
  "chart-loss",
];

const tokens = parseTokens(tokensCss);

describe("design tokens", () => {
  it.each(requiredTokens)("defines --%s and exposes it to Tailwind", (name) => {
    expect(tokens.get(name)).toMatch(/^#[0-9A-F]{6}$/);
    expect(tokensCss).toContain(`--color-${name}: var(--${name});`);
  });

  it("uses lime #A3E635 as the primary accent", () => {
    expect(tokens.get("primary")).toBe("#A3E635");
  });

  it.each([
    ["primary-foreground", "primary", 4.5],
    ["foreground", "background", 4.5],
    ["muted-foreground", "background", 4.5],
    ["muted-foreground", "card", 4.5],
    ["destructive-foreground", "destructive", 4.5],
    ["profit", "background", 4.5],
    ["loss", "background", 4.5],
    ["ring", "background", 3],
    ["sidebar-primary", "sidebar", 3],
  ])("keeps %s on %s at a contrast of at least %s:1", (front, back, minimum) => {
    expect(contrast(token(front), token(back))).toBeGreaterThanOrEqual(minimum);
  });
});

function parseTokens(css: string) {
  const root = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";
  const entries = [...root.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(
    ([, name = "", value = ""]) => [name, value.trim().toUpperCase()] as const,
  );

  return new Map(entries);
}

function token(name: string) {
  const value = tokens.get(name);

  if (!value) {
    throw new Error(`Missing token --${name}`);
  }

  return value;
}

function contrast(front: string, back: string) {
  const lighter = Math.max(luminance(front), luminance(back));
  const darker = Math.min(luminance(front), luminance(back));

  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string) {
  const linear = (start: number) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;

    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}
