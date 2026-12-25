import { randomUUID } from "node:crypto";

import { Prisma, type PrismaClient } from "@naji/database";

import type { LoadableGame } from "./games.js";
import { CURATED_PREFIX, type Skipped, type Snapshot, toSnapshot } from "./snapshot.js";
import type { SourceClient } from "./source.js";

const MAX_DROP_RATIO = 0.2;
const BATCH_SIZE = 5_000;
const TRANSACTION_TIMEOUT_MS = 5 * 60_000;

export type LoadOptions = { dryRun?: boolean; allowLargeDrop?: boolean };

export type Changes = { added: number; renamed: number; updated: number; restored: number; retired: number };

export type LoadReport = {
  items: Changes;
  servers: Changes;
  services: Changes;
  categories: Changes;
  skipped: Skipped[];
};

type Tx = Prisma.TransactionClient;
type Table = "referenceCategory" | "referenceItem" | "referenceServer" | "referenceService";
type NextRow = { gameId: string; sourceId: string; name: string; namePt?: string | null; kind?: string };
type StoredRow = NextRow & { id: string; retiredAt: Date | null } & Record<string, unknown>;
type SavedRow = NextRow & { id: string; retiredAt: null };
type Diff = { table: Table; activeBefore: StoredRow[]; saved: SavedRow[]; retired: StoredRow[]; changes: Changes };

export async function loadGame(
  prisma: PrismaClient,
  client: SourceClient,
  { curated, fetch }: LoadableGame,
  { dryRun = false, allowLargeDrop = false }: LoadOptions = {},
): Promise<LoadReport> {
  const snapshot = toSnapshot(curated, await fetch(client));

  return prisma.$transaction(
    async (tx) => {
      if (!(await lockGame(tx, curated.slug))) {
        throw new Error(`Another load of ${curated.slug} is running`);
      }

      const stored = await tx.referenceGame.findUnique({ where: { slug: curated.slug }, select: { id: true } });
      const gameId = stored?.id ?? randomUUID();
      const diffs = await compare(tx, gameId, snapshot);

      if (!allowLargeDrop) {
        refuseLargeDrop(diffs.items, "items");
        refuseLargeDrop(diffs.servers, "servers");
      }

      if (!dryRun) {
        const { slug, name, namePt = null, sources } = curated;
        const data = { name, namePt, sources, loadedAt: new Date() };

        await tx.referenceGame.upsert({ where: { slug }, create: { id: gameId, slug, ...data }, update: data });

        for (const diff of [diffs.categories, diffs.servers, diffs.items, diffs.services]) {
          await write(tx, diff);
        }
      }

      return {
        items: diffs.items.changes,
        servers: diffs.servers.changes,
        services: diffs.services.changes,
        categories: diffs.categories.changes,
        skipped: snapshot.skipped,
      };
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );
}

export async function setGameActive(prisma: PrismaClient, slug: string, active: boolean): Promise<void> {
  const { count } = await prisma.referenceGame.updateMany({ where: { slug }, data: { active } });

  if (count === 0) {
    throw new Error(`${slug} was never loaded`);
  }
}

export async function lockGame(tx: Tx, slug: string): Promise<boolean> {
  const [result] = await tx.$queryRaw<{ locked: boolean }[]>`
    SELECT pg_try_advisory_xact_lock(hashtextextended(${`reference-load:${slug}`}, 0)) AS "locked"
  `;

  return result?.locked ?? false;
}

async function compare(tx: Tx, gameId: string, snapshot: Snapshot) {
  const categories = await diffTable(
    tx,
    "referenceCategory",
    gameId,
    snapshot.categories.map((category) => ({ gameId, ...category })),
  );
  const categoryIds = new Map(categories.kept.map(({ kind, name, id }) => [`${kind}:${name}`, id]));
  const inCategory = <T extends { category: string }>(kind: string, { category, ...entry }: T) => {
    const categoryId = categoryIds.get(`${kind}:${category}`);

    if (!categoryId) {
      throw new Error(`Unknown category ${category}`);
    }

    return { gameId, categoryId, ...entry };
  };

  return {
    categories,
    servers: await diffTable(
      tx,
      "referenceServer",
      gameId,
      snapshot.servers.map((server) => ({ gameId, ...server })),
    ),
    items: await diffTable(
      tx,
      "referenceItem",
      gameId,
      snapshot.items.map((item) => inCategory("ASSET", item)),
    ),
    services: await diffTable(
      tx,
      "referenceService",
      gameId,
      snapshot.services.map((service) => inCategory("SERVICE", service)),
    ),
  };
}

async function diffTable(tx: Tx, table: Table, gameId: string, next: NextRow[]): Promise<Diff & { kept: SavedRow[] }> {
  const stored = await tx.$queryRaw<StoredRow[]>`SELECT * FROM ${identifier(table)} WHERE "gameId" = ${gameId}`;
  const storedByKey = new Map(stored.map((row) => [keyOf(row), row]));
  const activeBefore = stored.filter(({ retiredAt }) => retiredAt === null);
  const changes: Changes = { added: 0, renamed: 0, updated: 0, restored: 0, retired: 0 };
  const kept: SavedRow[] = [];
  const saved: SavedRow[] = [];

  for (const row of next) {
    const current = storedByKey.get(keyOf(row));
    const change = changeOf(current, row);
    const keptRow = { ...row, id: current?.id ?? randomUUID(), retiredAt: null };

    kept.push(keptRow);

    if (change) {
      changes[change] += 1;
      saved.push(keptRow);
    }
  }

  const nextKeys = new Set(next.map(keyOf));
  const retired = activeBefore.filter((row) => !nextKeys.has(keyOf(row)));

  changes.retired = retired.length;

  return { table, activeBefore, kept, saved, retired, changes };
}

function changeOf(current: StoredRow | undefined, next: NextRow): Exclude<keyof Changes, "retired"> | null {
  if (!current) {
    return "added";
  }

  if (current.retiredAt !== null) {
    return "restored";
  }

  if (current.name !== next.name || (current.namePt ?? null) !== (next.namePt ?? null)) {
    return "renamed";
  }

  return Object.entries(next).some(([column, value]) => current[column] !== value) ? "updated" : null;
}

function refuseLargeDrop({ activeBefore, retired }: Diff, kind: string): void {
  const imported = activeBefore.filter(isImported).length;
  const dropped = retired.filter(isImported).length;

  if (dropped > imported * MAX_DROP_RATIO) {
    throw new Error(`${dropped} of ${imported} ${kind} would be retired. Check the source, then allow a large drop`);
  }
}

async function write(tx: Tx, { table, saved, retired }: Diff): Promise<void> {
  const target = identifier(table);

  for (let start = 0; start < saved.length; start += BATCH_SIZE) {
    const batch = saved.slice(start, start + BATCH_SIZE);
    const updates = Object.keys(batch[0] ?? {}).map(
      (column) => Prisma.sql`${identifier(column)} = EXCLUDED.${identifier(column)}`,
    );

    await tx.$executeRaw`
      INSERT INTO ${target}
      SELECT * FROM jsonb_populate_recordset(NULL::${target}, ${JSON.stringify(batch)}::jsonb)
      ON CONFLICT ("id") DO UPDATE SET ${Prisma.join(updates)}
    `;
  }

  if (retired.length > 0) {
    await tx.$executeRaw`
      UPDATE ${target} SET "retiredAt" = timezone('UTC', now()) WHERE "id" = ANY(${retired.map(({ id }) => id)})
    `;
  }
}

function keyOf({ kind, sourceId }: NextRow): string {
  return `${kind ?? ""}:${sourceId}`;
}

function isImported({ sourceId }: NextRow): boolean {
  return !sourceId.startsWith(CURATED_PREFIX);
}

function identifier(name: string): Prisma.Sql {
  return Prisma.raw(`"${name}"`);
}
