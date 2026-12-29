import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

const SOURCE = resolve(import.meta.dirname, "../..");
const IMPORTED_PATH = /\b(?:from|import)\s*\(?\s*"(@\/|\.{1,2}\/)([^"]+)"/g;

const ALLOWED_FEATURES: Record<string, string[]> = {
  account: [],
  auth: [],
  catalog: [],
  communities: [],
  customers: ["communities"],
  inventory: ["transactions"],
  landing: ["account"],
  performance: ["transactions"],
  transactions: ["catalog"],
};

const CATALOG_LAYERS: Record<string, string[]> = {
  games: ["categories", "components", "reference"],
  categories: ["components", "reference"],
  components: ["reference"],
  reference: [],
};

const GENERIC_FOLDERS = [
  "components/effects",
  "components/filters",
  "components/layout",
  "components/ui",
  "components/values",
  "hooks",
  "shared",
];

describe("import boundaries", () => {
  it("covers every feature", async () => {
    expect((await readdir(join(SOURCE, "features"))).sort()).toEqual(Object.keys(ALLOWED_FEATURES).sort());
  });

  it.each(Object.entries(ALLOWED_FEATURES))("%s imports only the features it may", async (feature, allowed) => {
    const permitted = [feature, ...allowed].map((name) => `features/${name}/`);
    const imports = await importsOf(`features/${feature}`);

    expect(imports.length).toBeGreaterThan(0);
    expect(imports.filter(({ path }) => isAbove(path) && !permitted.some((prefix) => path.startsWith(prefix)))).toEqual(
      [],
    );
  });

  it.each(Object.keys(ALLOWED_FEATURES))("%s holds only folders and an optional page.tsx", async (feature) => {
    const entries = await readdir(join(SOURCE, "features", feature), { withFileTypes: true });
    const files = entries.filter((entry) => !entry.isDirectory()).map(({ name }) => name);

    expect(files.filter((name) => name !== "page.tsx")).toEqual([]);
  });

  it("covers every part of catalog", async () => {
    const parts = await readdir(join(SOURCE, "features/catalog"));

    expect(parts.filter((part) => part !== "tests").sort()).toEqual(Object.keys(CATALOG_LAYERS).sort());
  });

  it.each(Object.entries(CATALOG_LAYERS))("catalog/%s imports only the parts below it", async (part, below) => {
    const permitted = [part, ...below].map((name) => `features/catalog/${name}/`);
    const imports = await importsOf(`features/catalog/${part}`);

    expect(imports.length).toBeGreaterThan(0);
    expect(
      imports.filter(
        ({ path }) => path.startsWith("features/catalog/") && !permitted.some((prefix) => path.startsWith(prefix)),
      ),
    ).toEqual([]);
  });

  it.each(GENERIC_FOLDERS)("%s imports no feature", async (folder) => {
    const imports = await importsOf(folder);

    expect(imports.length).toBeGreaterThan(0);
    expect(imports.filter(({ path }) => isAbove(path))).toEqual([]);
  });
});

function isAbove(path: string): boolean {
  return /^(features|app|routes)\//.test(path);
}

async function importsOf(folder: string): Promise<{ file: string; path: string }[]> {
  const entries = await readdir(join(SOURCE, folder), { recursive: true, withFileTypes: true });
  const files = entries.filter(({ name, parentPath }) => /\.tsx?$/.test(name) && !parentPath.includes("/tests"));
  const imports = await Promise.all(
    files.map(async ({ name, parentPath }) => {
      const source = await readFile(join(parentPath, name), "utf8");

      return [...source.matchAll(IMPORTED_PATH)].map(([, base, path = ""]) => ({
        file: relative(SOURCE, join(parentPath, name)),
        path: base === "@/" ? path : relative(SOURCE, resolve(parentPath, `${base}${path}`)),
      }));
    }),
  );

  return imports.flat();
}
