import { PrismaClient } from "@naji/database";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../../test/support/db.js";
import { ASSET_CATEGORIES, type CuratedGame, SERVICE_CATEGORIES } from "../curated/curated-game.js";
import type { LoadableGame } from "../games.js";
import { run } from "../load.js";
import { type LoadOptions, loadGame, lockGame } from "../loader.js";
import { createSourceClient, type ImportedCatalog } from "../source.js";

const CURATED: CuratedGame = {
  slug: "sample",
  name: "Sample",
  sources: [{ name: "Sample Wiki", url: "https://sample.test" }],
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: SERVICE_CATEGORIES,
  currencies: [{ id: "gold", name: "Gold", namePt: "Ouro" }],
  services: [{ id: "quest", name: "Quest", namePt: "Missão", category: "Quest" }],
};

const UNCHANGED = { added: 0, renamed: 0, updated: 0, restored: 0, retired: 0 };

type Named = { sourceId: string; name: string };

function item(sourceId: string | number, name: string) {
  return { sourceId: String(sourceId), name, category: "Item" };
}

function numbered(count: number) {
  return Array.from({ length: count }, (_, index) => item(index + 1, `Rune ${index + 1}`));
}

function gameOf(items: ImportedCatalog["items"], servers: Named[] = [], curated = CURATED): LoadableGame {
  return { curated, fetch: async () => ({ items, servers }) };
}

describe("reference load", () => {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_TEST }),
  });
  const client = createSourceClient();

  beforeEach(() => resetDatabase(prisma));

  afterAll(() => prisma.$disconnect());

  function load(game: LoadableGame, options?: LoadOptions) {
    return loadGame(prisma, client, game, options);
  }

  async function runCommand(games: LoadableGame[], ...args: string[]) {
    const lines: string[] = [];
    const exitCode = await run(args, { prisma, client, games, log: (line) => lines.push(line) });

    return { exitCode, output: lines.join("\n") };
  }

  function itemNames(where = {}) {
    return prisma.referenceItem
      .findMany({ where: { retiredAt: null, ...where }, orderBy: { name: "asc" } })
      .then((items) => items.map(({ name }) => name));
  }

  it("stores the curated and imported entries with their search text", async () => {
    const report = await load(gameOf([item(1, " Magic Sword ")], [{ sourceId: "antica", name: "Antica" }]));
    const game = await prisma.referenceGame.findUniqueOrThrow({
      where: { slug: "sample" },
      include: { items: { include: { category: true }, orderBy: { name: "asc" } }, servers: true, services: true },
    });

    expect(report.items).toEqual({ ...UNCHANGED, added: 2 });
    expect(game).toMatchObject({ name: "Sample", active: true, loadedAt: expect.any(Date), sources: CURATED.sources });
    expect(game.items).toMatchObject([
      { sourceId: "curated:gold", namePt: "Ouro", searchText: "\ngold\nouro\n", category: { name: "Currency" } },
      { sourceId: "1", name: "Magic Sword", searchText: "\nmagic sword\n", category: { name: "Item" } },
    ]);
    expect(game.servers).toMatchObject([{ name: "Antica" }]);
    expect(game.services).toMatchObject([{ sourceId: "curated:quest", namePt: "Missão" }]);
  });

  it("changes nothing on a second run", async () => {
    const game = gameOf(numbered(5), [{ sourceId: "antica", name: "Antica" }]);

    await load(game);
    const before = await prisma.referenceItem.findMany({ orderBy: { id: "asc" } });
    const report = await load(game);

    expect(report).toEqual({
      items: UNCHANGED,
      servers: UNCHANGED,
      services: UNCHANGED,
      categories: UNCHANGED,
      skipped: [],
    });
    expect(await prisma.referenceItem.findMany({ orderBy: { id: "asc" } })).toEqual(before);
  });

  it("renames, retires, and restores while keeping each entry's id", async () => {
    await load(gameOf(numbered(6)));
    const { id } = await prisma.referenceItem.findFirstOrThrow({ where: { sourceId: "6" } });

    const changed = await load(gameOf([item(1, "Fire Rune"), ...numbered(5).slice(1)]));

    expect(changed.items).toEqual({ ...UNCHANGED, renamed: 1, retired: 1 });
    expect(await prisma.referenceItem.findFirstOrThrow({ where: { sourceId: "1" } })).toMatchObject({
      name: "Fire Rune",
      searchText: "\nfire rune\n",
    });
    expect(await prisma.referenceItem.findUniqueOrThrow({ where: { id } })).toMatchObject({
      retiredAt: expect.any(Date),
    });

    const restored = await load(gameOf([item(1, "Fire Rune"), ...numbered(6).slice(1)]));

    expect(restored.items).toEqual({ ...UNCHANGED, restored: 1 });
    expect(await prisma.referenceItem.findUniqueOrThrow({ where: { id } })).toMatchObject({ retiredAt: null });
  });

  it("moves an item to another category without calling it a rename", async () => {
    await load(gameOf([item(1, "Hero")]));

    const report = await load(gameOf([{ ...item(1, "Hero"), category: "Character" }]));

    expect(report.items).toEqual({ ...UNCHANGED, updated: 1 });
    expect(await itemNames({ category: { name: "Character" } })).toEqual(["Hero"]);
  });

  it.each([
    ["an empty source", [], "The source returned no items"],
    ["a blank name", [item(1, " ")], "Too small"],
    ["an unknown category", [{ ...item(1, "Axe"), category: "Weapon" }], "Unknown category Weapon"],
  ])("keeps the current data on %s", async (_case, items, message) => {
    await load(gameOf(numbered(2)));

    await expect(load(gameOf(items))).rejects.toThrow(message);
    expect(await itemNames()).toEqual(["Gold", "Rune 1", "Rune 2"]);
  });

  it("refuses a 21% drop unless it is allowed", async () => {
    await load(gameOf(numbered(100)));

    await expect(load(gameOf(numbered(79)))).rejects.toThrow("21 of 100 items would be retired");
    expect(await itemNames()).toHaveLength(101);

    const report = await load(gameOf(numbered(79)), { allowLargeDrop: true });

    expect(report.items.retired).toBe(21);
    expect(await itemNames()).toHaveLength(80);
  });

  it("accepts a 20% drop and guards servers separately", async () => {
    const servers = Array.from({ length: 5 }, (_, index) => ({ sourceId: `s${index}`, name: `Server ${index}` }));

    await load(gameOf(numbered(10), servers));

    await expect(load(gameOf(numbered(10), servers.slice(2)))).rejects.toThrow("2 of 5 servers would be retired");
    expect((await load(gameOf(numbered(8), servers.slice(1)))).servers.retired).toBe(1);
  });

  it("skips and reports long and repeated names, keeping the first by numeric id", async () => {
    const report = await load(
      gameOf([item(10, "fire rune"), item(9, "Fire Rune"), item(11, "x".repeat(101)), item(12, "gold")]),
    );

    expect(await itemNames({ sourceId: { in: ["9", "10", "11", "12"] } })).toEqual(["Fire Rune"]);
    expect(report.skipped).toEqual([
      { name: "fire rune", reason: "repeated" },
      { name: "x".repeat(101), reason: "too long" },
      { name: "gold", reason: "repeated" },
    ]);
  });

  it("keeps one name for an id listed twice, whatever the source order", async () => {
    const names = [item(1, "Death guard (tier 50)"), item(1, "Death guard")];

    const report = await load(gameOf(names));
    const reordered = await load(gameOf(names.toReversed()));

    expect(await itemNames({ sourceId: "1" })).toEqual(["Death guard"]);
    expect(report.skipped).toEqual([{ name: "Death guard (tier 50)", reason: "repeated" }]);
    expect(reordered.items).toEqual(UNCHANGED);
  });

  it("writes nothing on a dry run and still reports", async () => {
    const fresh = await load(gameOf(numbered(3)), { dryRun: true });

    expect(fresh.items.added).toBe(4);
    expect(await prisma.referenceGame.count()).toBe(0);

    await load(gameOf(numbered(6)));
    const changed = await load(gameOf(numbered(5)), { dryRun: true });

    expect(changed.items.retired).toBe(1);
    expect(await itemNames()).toHaveLength(7);
  });

  it("refuses to run while another load of the same game holds the lock", async () => {
    await prisma.$transaction(async (tx) => {
      expect(await lockGame(tx, "sample")).toBe(true);
      await expect(load(gameOf(numbered(1)))).rejects.toThrow("Another load of sample is running");
      await load(gameOf(numbered(1), [], { ...CURATED, slug: "other" }));
    });

    expect((await prisma.referenceGame.findMany()).map(({ slug }) => slug)).toEqual(["other"]);
  });

  it("loads the other games and exits with an error when one fails", async () => {
    const broken: LoadableGame = {
      curated: { ...CURATED, slug: "broken" },
      fetch: async () => {
        throw new Error("HTTP 500");
      },
    };

    const { exitCode, output } = await runCommand([broken, gameOf(numbered(1))]);

    expect(exitCode).toBe(1);
    expect(output).toContain("broken: failed, nothing written. HTTP 500");
    expect(output).toContain("sample: items added 2");
    expect((await prisma.referenceGame.findMany()).map(({ slug }) => slug)).toEqual(["sample"]);
  });

  it("loads only the named games and rejects an unknown one", async () => {
    const other = gameOf(numbered(1), [], { ...CURATED, slug: "other" });

    expect((await runCommand([gameOf(numbered(1)), other], "other")).exitCode).toBe(0);
    expect((await runCommand([gameOf(numbered(1)), other], "missing")).exitCode).toBe(1);
    expect((await prisma.referenceGame.findMany()).map(({ slug }) => slug)).toEqual(["other"]);
  });

  it("deactivates a game, which a later load does not undo, and activates it again", async () => {
    const games = [gameOf(numbered(1))];
    const isActive = async () => (await prisma.referenceGame.findUniqueOrThrow({ where: { slug: "sample" } })).active;

    await runCommand(games);
    await runCommand(games, "--deactivate", "sample");
    await runCommand(games);
    expect(await isActive()).toBe(false);

    await runCommand(games, "--activate", "sample");
    expect(await isActive()).toBe(true);
  });
});
