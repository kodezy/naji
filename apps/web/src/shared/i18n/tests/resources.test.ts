import { describe, expect, it } from "vitest";

import { NAMESPACES, resources } from "../i18n";

function keys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(([key, nested]) =>
    keys(nested, prefix ? `${prefix}.${key}` : key),
  );
}

function interpolations(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].flatMap((match) => (match[1] ? [match[1]] : [])).sort();
}

describe("translation resources", () => {
  it("has the same keys and interpolation variables in both languages", () => {
    for (const namespace of NAMESPACES) {
      const english = resources["en-US"][namespace] as Record<string, unknown>;
      const portuguese = resources["pt-BR"][namespace] as Record<string, unknown>;
      const englishKeys = keys(english).sort();
      const portugueseKeys = keys(portuguese).sort();

      expect(portugueseKeys, namespace).toEqual(englishKeys);

      for (const key of englishKeys) {
        const englishValue = key
          .split(".")
          .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], english);
        const portugueseValue = key
          .split(".")
          .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], portuguese);

        if (typeof englishValue === "string" && typeof portugueseValue === "string") {
          expect(interpolations(portugueseValue), `${namespace}:${key}`).toEqual(interpolations(englishValue));
        }
      }
    }
  });
});
