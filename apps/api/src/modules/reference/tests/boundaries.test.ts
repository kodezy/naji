import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const MODULES = fileURLToPath(new URL("../..", import.meta.url));

describe("reference boundaries", () => {
  it.each(["performance", "inventory", "transactions/assets/ledger"])("%s never imports it", async (directory) => {
    const files = await sourceFiles(join(MODULES, directory));
    const sources = await Promise.all(files.map((file) => readFile(file, "utf8")));

    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((_, index) => sources[index]?.match(/from "[^"]*\/reference\//))).toEqual([]);
  });

  it("imports no other domain module", async () => {
    const files = await sourceFiles(join(MODULES, "reference"));
    const sources = await Promise.all(files.map((file) => readFile(file, "utf8")));
    const domains = (await readdir(MODULES)).filter((name) => name !== "reference");
    const imports = new RegExp(`from "(\\.\\./)+(${domains.join("|")})/`);

    expect(files.filter((_, index) => imports.test(sources[index] ?? ""))).toEqual([]);
  });
});

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });

  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts") && !entry.parentPath.includes("/tests"))
    .map((entry) => join(entry.parentPath, entry.name));
}
