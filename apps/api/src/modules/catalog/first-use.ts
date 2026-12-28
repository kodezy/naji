import { Prisma } from "@naji/database";

import { conflict } from "../../shared/http/app-error.js";

export type FirstUseScope = { userId: string; gameId: string; referenceGameId: string | null };
type FirstUseEntry = { referenceId: string; name: string };
type FirstUseCategory = FirstUseEntry & { icon: string };
type CategorizedFirstUse = FirstUseEntry & { category: FirstUseCategory; chosenCategoryId?: string | undefined };

type Tx = Prisma.TransactionClient;
type Table = "server" | "category" | "serviceCategory" | "asset" | "service";
type NewRecord = FirstUseEntry & { userId: string; gameId: string };
type Insert = (record: NewRecord) => Promise<unknown>;

export function ensureServer(tx: Tx, scope: FirstUseScope, entry: FirstUseEntry): Promise<string> {
  return findOrCreate(tx, "server", scope, entry, (data) => tx.server.createMany({ data, skipDuplicates: true }));
}

export function ensureAsset(tx: Tx, scope: FirstUseScope, entry: CategorizedFirstUse): Promise<string> {
  return findOrCreate(tx, "asset", scope, entry, async (record) => {
    const categoryId = entry.chosenCategoryId ?? (await ensureCategory(tx, "category", scope, entry.category));

    await tx.asset.createMany({ data: { ...record, categoryId }, skipDuplicates: true });
  });
}

export function ensureService(tx: Tx, scope: FirstUseScope, entry: CategorizedFirstUse): Promise<string> {
  return findOrCreate(tx, "service", scope, entry, async (record) => {
    const serviceCategoryId =
      entry.chosenCategoryId ?? (await ensureCategory(tx, "serviceCategory", scope, entry.category));

    await tx.service.createMany({ data: { ...record, serviceCategoryId }, skipDuplicates: true });
  });
}

function ensureCategory(
  tx: Tx,
  table: "category" | "serviceCategory",
  scope: FirstUseScope,
  { icon, ...entry }: FirstUseCategory,
): Promise<string> {
  return findOrCreate(tx, table, scope, entry, (record) => {
    const data = { ...record, icon };

    return table === "category"
      ? tx.category.createMany({ data, skipDuplicates: true })
      : tx.serviceCategory.createMany({ data, skipDuplicates: true });
  });
}

async function findOrCreate(
  tx: Tx,
  table: Table,
  scope: FirstUseScope,
  { referenceId, name }: FirstUseEntry,
  insert: Insert,
): Promise<string> {
  const { userId, gameId } = scope;
  const existing = await find(tx, table, scope, { referenceId, name });

  if (existing?.referenceId) {
    return existing.id;
  }

  if (!existing) {
    await insert({ userId, gameId, referenceId, name });
  }

  const record = existing ?? (await find(tx, table, scope, { referenceId, name }));

  if (!record) {
    throw conflict("A linked record changed during the request; try again");
  }

  if (!record.referenceId) {
    await link(tx, table, scope, record.id, referenceId);
  }

  return record.id;
}

async function find(tx: Tx, table: Table, { userId, gameId }: FirstUseScope, { referenceId, name }: FirstUseEntry) {
  const [row] = await tx.$queryRaw<{ id: string; referenceId: string | null }[]>`
    SELECT "id", "referenceId" FROM ${identifier(table)}
    WHERE "userId" = ${userId} AND "gameId" = ${gameId}
      AND ("referenceId" = ${referenceId} OR lower("name") = lower(${name}))
    ORDER BY "referenceId" IS NOT DISTINCT FROM ${referenceId} DESC
    LIMIT 1
  `;

  return row;
}

async function link(tx: Tx, table: Table, { userId, gameId }: FirstUseScope, id: string, referenceId: string) {
  await tx.$executeRaw`
    UPDATE ${identifier(table)} SET "referenceId" = ${referenceId}
    WHERE "userId" = ${userId} AND "gameId" = ${gameId} AND "id" = ${id} AND "referenceId" IS NULL
  `;
}

function identifier(table: Table): Prisma.Sql {
  return Prisma.raw(`"${table}"`);
}
