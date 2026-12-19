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

const sharedContrasts = [
  ["primary-foreground", "primary", 4.5],
  ["foreground", "background", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["destructive-foreground", "destructive", 4.5],
  ["profit", "background", 4.5],
  ["loss", "background", 4.5],
  ["ring", "background", 3],
  ["sidebar-primary", "sidebar", 3],
] as const;

const themes = [
  {
    name: "dark",
    selector: "\\.dark",
    primary: "#A3E635",
    contrasts: sharedContrasts,
  },
  {
    name: "light",
    selector: ":root",
    primary: "#84CC16",
    contrasts: [...sharedContrasts, ["sidebar-primary-foreground", "sidebar-primary", 4.5]],
  },
] as const;

describe.each(themes)("$name design tokens", ({ selector, primary, contrasts }) => {
  const tokens = parseTokens(tokensCss, selector);

  function token(name: string) {
    const value = tokens.get(name);

    if (!value) {
      throw new Error(`Missing token --${name}`);
    }

    return value;
  }

  it.each(requiredTokens)("defines --%s", (name) => {
    expect(tokens.get(name)).toMatch(/^#[0-9A-F]{6}$/);
  });

  it(`uses ${primary} as the primary accent`, () => {
    expect(tokens.get("primary")).toBe(primary);
  });

  it.each(contrasts)("keeps %s on %s at a contrast of at least %s:1", (front, back, minimum) => {
    expect(contrast(token(front), token(back))).toBeGreaterThanOrEqual(minimum);
  });
});

describe("design tokens in Tailwind", () => {
  it.each(requiredTokens)("exposes --%s", (name) => {
    expect(tokensCss).toContain(`--color-${name}: var(--${name});`);
  });
});

function parseTokens(css: string, selector: string) {
  const block = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  const entries = [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(
    ([, name = "", value = ""]) => [name, value.trim().toUpperCase()] as const,
  );

  return new Map(entries);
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
