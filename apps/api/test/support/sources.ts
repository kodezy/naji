import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const MODULES = fileURLToPath(new URL("../../src/modules", import.meta.url));

export async function moduleNames(): Promise<string[]> {
  const entries = await readdir(MODULES, { withFileTypes: true });

  return entries.filter((entry) => entry.isDirectory()).map(({ name }) => name);
}

export async function importsOf(module: string, targets: string[]): Promise<string[]> {
  const files = await sourceFiles(join(MODULES, module));

  if (files.length === 0) {
    throw new Error(`No source files in the ${module} module`);
  }

  const sources = await Promise.all(files.map((file) => readFile(file, "utf8")));
  const imports = new RegExp(`from "(\\.\\./)+(${targets.join("|")})/`);

  return files.filter((_, index) => imports.test(sources[index] ?? ""));
}

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });

  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts") && !entry.parentPath.includes("/tests"))
    .map((entry) => join(entry.parentPath, entry.name));
}
