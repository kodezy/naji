import { parseArgs } from "node:util";

import { PrismaClient } from "@naji/database";
import { PrismaPg } from "@prisma/adapter-pg";

import { LOADABLE_GAMES, type LoadableGame } from "./games.js";
import { type Changes, type LoadReport, loadGame, setGameActive } from "./loader.js";
import { createSourceClient, type SourceClient } from "./source.js";

const USAGE = `Usage: load.js [game...] [--dry-run] [--allow-large-drop]
       load.js --activate <game> | --deactivate <game>`;

type LoadDependencies = {
  prisma: PrismaClient;
  client: SourceClient;
  games: LoadableGame[];
  log: (line: string) => void;
};

export async function run(args: string[], { prisma, client, games, log }: LoadDependencies): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      "allow-large-drop": { type: "boolean", default: false },
      activate: { type: "string" },
      deactivate: { type: "string" },
    },
  });
  const slug = values.activate ?? values.deactivate;

  if (slug) {
    await setGameActive(prisma, slug, values.activate !== undefined);
    log(`${slug}: ${values.activate ? "active" : "inactive"}`);

    return 0;
  }

  const unknown = positionals.filter((name) => !games.some(({ curated }) => curated.slug === name));

  if (unknown.length > 0) {
    log(`Unknown game: ${unknown.join(", ")}. Known games: ${games.map(({ curated }) => curated.slug).join(", ")}`);
    log(USAGE);

    return 1;
  }

  const chosen = positionals.length > 0 ? games.filter(({ curated }) => positionals.includes(curated.slug)) : games;
  const options = { dryRun: values["dry-run"], allowLargeDrop: values["allow-large-drop"] };
  let exitCode = 0;

  for (const game of chosen) {
    const { slug: name } = game.curated;

    try {
      const report = await loadGame(prisma, client, game, options);

      for (const line of describe(report)) {
        log(`${name}${options.dryRun ? " (dry run)" : ""}: ${line}`);
      }
    } catch (error) {
      exitCode = 1;
      log(`${name}: failed, nothing written. ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return exitCode;
}

function describe({ skipped, ...kinds }: LoadReport): string[] {
  return [
    ...Object.entries(kinds).map(([kind, changes]) => `${kind} ${describeChanges(changes)}`),
    `skipped ${skipped.length}`,
    ...skipped.map(({ name, reason }) => `skipped (${reason}) ${name}`),
  ];
}

function describeChanges(changes: Changes): string {
  return Object.entries(changes)
    .map(([change, count]) => `${change} ${count}`)
    .join(", ");
}

if (import.meta.main) {
  const { DATABASE_URL } = process.env;

  if (!DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

  try {
    process.exitCode = await run(process.argv.slice(2), {
      prisma,
      client: createSourceClient(),
      games: LOADABLE_GAMES,
      log: console.log,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
