import { Prisma } from "@naji/database";
import type {
  CreateCategoryInput,
  CreateServiceTypeInput,
  ReferenceLocale,
  UpdateAssetInput,
  UpdateCategoryInput,
  UpdateServiceInput,
  UpdateServiceTypeInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { containsText } from "../../shared/prisma/contains.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";

export const LINKED_TABLES = ["server", "category", "serviceType", "asset", "service"] as const;

type LinkedTable = (typeof LINKED_TABLES)[number];
type Named = { gameId: string; name: string };
type NewCategory = { name: string; icon: string; referenceId?: string };

type NewEntry = { name: string; referenceId: string; categoryReferenceId: string };

type NewGame = {
  name: string;
  referenceId?: string;
  categories: readonly NewCategory[];
  serviceTypes: readonly NewCategory[];
  currencies: readonly NewEntry[];
  services: readonly NewEntry[];
  servers: readonly { name: string; referenceId: string }[];
};

type AssetPageQuery = {
  assetIds: string[];
  items: Prisma.Sql;
  locale: ReferenceLocale;
  page: number;
  pageSize: number;
};

type AssetPageRow = { total: number; rows: { assetId: string | null; itemId: string | null; name: string }[] };

@Injectable()
export class CatalogRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  listGames(userId: string) {
    return this.prisma.game.findMany({ where: { userId }, orderBy: { name: "asc" } });
  }

  findGame(userId: string, id: string, db: Prisma.TransactionClient = this.prisma) {
    return db.game.findFirst({ where: { id, userId } });
  }

  async gameExists(userId: string, id: string) {
    return (await this.prisma.game.findFirst({ where: { id, userId }, select: { id: true } })) !== null;
  }

  createGame(userId: string, { name, referenceId, ...contents }: NewGame) {
    const { categories, serviceTypes, currencies, services, servers } = contents;

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.game.create({ data: { userId, name, referenceId } });
      const scope = { userId, gameId: created.id };
      const createdCategories = await tx.category.createManyAndReturn({
        data: categories.map((category) => ({ ...scope, ...category })),
      });

      const createdTypes = await tx.serviceType.createManyAndReturn({
        data: serviceTypes.map((type) => ({ ...scope, ...type })),
      });

      await tx.server.createMany({ data: servers.map((server) => ({ ...scope, ...server })) });
      await tx.asset.createMany({
        data: withCategory(currencies, createdCategories).map(([entry, categoryId]) => ({
          ...scope,
          ...entry,
          categoryId,
        })),
      });
      await tx.service.createMany({
        data: withCategory(services, createdTypes).map(([entry, serviceTypeId]) => ({
          ...scope,
          ...entry,
          serviceTypeId,
        })),
      });

      return created;
    });
  }

  updateGame(userId: string, id: string, name: string) {
    return this.prisma.game.update({ where: { id, userId }, data: { name } });
  }

  async deleteGame(userId: string, id: string) {
    await this.prisma.game.delete({ where: { id, userId } });
  }

  async gameContents(userId: string, gameId: string, db: Prisma.TransactionClient | PrismaService = this.prisma) {
    const [accounts, servers, assets, services, transactions] = await Promise.all([
      db.account.count({ where: { userId, gameId } }),
      db.server.count({ where: { userId, gameId } }),
      db.asset.count({ where: { userId, gameId } }),
      db.service.count({ where: { userId, gameId } }),
      db.transaction.count({ where: { userId, gameId } }),
    ]);

    return { accounts, servers, assets, services, transactions };
  }

  transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }

  async lockGame(tx: Prisma.TransactionClient, userId: string, id: string) {
    const [game] = await tx.$queryRaw<{ id: string; name: string; referenceId: string | null }[]>`
      SELECT "id", "name", "referenceId" FROM "game" WHERE "userId" = ${userId} AND "id" = ${id} FOR UPDATE
    `;

    return game;
  }

  setGameReference(tx: Prisma.TransactionClient, userId: string, id: string, referenceId: string | null) {
    return tx.game.update({ where: { id, userId }, data: { referenceId } });
  }

  listNames(tx: Prisma.TransactionClient, userId: string, gameId: string, table: LinkedTable) {
    return tx.$queryRaw<{ id: string; name: string }[]>`
      SELECT "id", "name" FROM ${identifier(table)} WHERE "userId" = ${userId} AND "gameId" = ${gameId}
    `;
  }

  attachReferences(
    tx: Prisma.TransactionClient,
    userId: string,
    table: LinkedTable,
    links: { id: string; referenceId: string }[],
  ): Promise<number> {
    return tx.$executeRaw`
      UPDATE ${identifier(table)} record SET "referenceId" = link."referenceId"
      FROM unnest(${links.map(({ id }) => id)}::text[], ${links.map(({ referenceId }) => referenceId)}::text[])
        AS link("id", "referenceId")
      WHERE record."userId" = ${userId} AND record."id" = link."id"
    `;
  }

  async clearReferences(tx: Prisma.TransactionClient, userId: string, gameId: string) {
    for (const table of LINKED_TABLES) {
      await tx.$executeRaw`
        UPDATE ${identifier(table)} SET "referenceId" = NULL
        WHERE "userId" = ${userId} AND "gameId" = ${gameId} AND "referenceId" IS NOT NULL
      `;
    }
  }

  async deleteGameWithContents(tx: Prisma.TransactionClient, userId: string, gameId: string) {
    await tx.service.deleteMany({ where: { userId, gameId } });
    await tx.asset.deleteMany({ where: { userId, gameId } });
    await tx.account.deleteMany({ where: { userId, gameId } });
    await tx.server.deleteMany({ where: { userId, gameId } });
    await tx.game.delete({ where: { id: gameId, userId } });
  }

  listAccounts(userId: string, gameId: string | undefined) {
    return this.prisma.account.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  findAccount(userId: string, id: string) {
    return this.prisma.account.findFirst({ where: { id, userId } });
  }

  createAccount(userId: string, { gameId, name }: Named) {
    return this.prisma.account.create({ data: { userId, gameId, name } });
  }

  updateAccount(userId: string, id: string, name: string) {
    return this.prisma.account.update({ where: { id, userId }, data: { name } });
  }

  async deleteAccount(userId: string, id: string) {
    await this.prisma.account.delete({ where: { id, userId } });
  }

  listServers(userId: string, gameId: string | undefined) {
    return this.prisma.server.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  findServer(userId: string, id: string) {
    return this.prisma.server.findFirst({ where: { id, userId } });
  }

  createServer(userId: string, { gameId, name }: Named) {
    return this.prisma.server.create({ data: { userId, gameId, name } });
  }

  updateServer(userId: string, id: string, name: string) {
    return this.prisma.server.update({ where: { id, userId }, data: { name } });
  }

  async deleteServer(userId: string, id: string) {
    await this.prisma.server.delete({ where: { id, userId } });
  }

  listCategories(userId: string, gameId: string | undefined) {
    return this.prisma.category.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  findCategory(userId: string, id: string) {
    return this.prisma.category.findFirst({ where: { id, userId } });
  }

  async categoryInGame(userId: string, id: string, gameId: string) {
    return (await this.prisma.category.findFirst({ where: { id, userId, gameId }, select: { id: true } })) !== null;
  }

  createCategory(userId: string, { gameId, name, icon }: CreateCategoryInput) {
    return this.prisma.category.create({ data: { userId, gameId, name, icon } });
  }

  updateCategory(userId: string, id: string, { name, icon }: UpdateCategoryInput) {
    return this.prisma.category.update({ where: { id, userId }, data: { name, icon } });
  }

  async deleteCategory(userId: string, id: string) {
    await this.prisma.category.delete({ where: { id, userId } });
  }

  countCategoryAssets(userId: string, categoryId: string) {
    return this.prisma.asset.count({ where: { userId, categoryId } });
  }

  listServiceTypes(userId: string, gameId: string | undefined) {
    return this.prisma.serviceType.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  findServiceType(userId: string, id: string) {
    return this.prisma.serviceType.findFirst({ where: { id, userId } });
  }

  async serviceTypeInGame(userId: string, id: string, gameId: string) {
    return (await this.prisma.serviceType.findFirst({ where: { id, userId, gameId }, select: { id: true } })) !== null;
  }

  createServiceType(userId: string, { gameId, name, icon }: CreateServiceTypeInput) {
    return this.prisma.serviceType.create({ data: { userId, gameId, name, icon } });
  }

  updateServiceType(userId: string, id: string, { name, icon }: UpdateServiceTypeInput) {
    return this.prisma.serviceType.update({ where: { id, userId }, data: { name, icon } });
  }

  async deleteServiceType(userId: string, id: string) {
    await this.prisma.serviceType.delete({ where: { id, userId } });
  }

  countServiceTypeServices(userId: string, serviceTypeId: string) {
    return this.prisma.service.count({ where: { userId, serviceTypeId } });
  }

  listServices(userId: string, gameId: string | undefined) {
    return this.prisma.service.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  findService(userId: string, id: string) {
    return this.prisma.service.findFirst({ where: { id, userId } });
  }

  createService(userId: string, { gameId, serviceTypeId, name }: Named & { serviceTypeId: string }) {
    return this.prisma.service.create({ data: { userId, gameId, serviceTypeId, name } });
  }

  updateService(userId: string, id: string, { name, serviceTypeId }: UpdateServiceInput) {
    return this.prisma.service.update({ where: { id, userId }, data: { name, serviceTypeId } });
  }

  async deleteService(userId: string, id: string) {
    await this.prisma.service.delete({ where: { id, userId } });
  }

  async serviceHasTransactions(userId: string, serviceId: string) {
    return (await this.prisma.serviceDetail.count({ where: { userId, serviceId } })) > 0;
  }

  listAssets(userId: string, gameId: string | undefined, search: string | undefined) {
    return this.prisma.asset.findMany({
      where: { userId, gameId, name: containsText(search) },
      orderBy: { name: "asc" },
    });
  }

  listAssetsWithEntry(userId: string, gameId: string) {
    return this.prisma.asset.findMany({ where: { userId, gameId }, include: { reference: true } });
  }

  async pageAssets(
    userId: string,
    gameId: string,
    { assetIds, items, locale, page, pageSize }: AssetPageQuery,
  ): Promise<AssetPageRow> {
    const owned = Prisma.sql`FROM "asset" WHERE "userId" = ${userId} AND "gameId" = ${gameId}`;
    const name = locale === "pt-BR" ? Prisma.sql`coalesce(item."namePt", item."name")` : Prisma.sql`item."name"`;
    const [result] = await this.prisma.$queryRaw<AssetPageRow[]>`
      WITH entry AS MATERIALIZED (
        SELECT "id" AS "assetId", "referenceId" AS "itemId", "name" ${owned} AND "id" = ANY(${assetIds})
        UNION ALL
        SELECT NULL, item."id", ${name} FROM (${items}) item
        WHERE item."id" NOT IN (SELECT "referenceId" ${owned} AND "referenceId" IS NOT NULL)
          AND lower(item."name") NOT IN (SELECT lower("name") ${owned})
          AND lower(coalesce(item."namePt", item."name")) NOT IN (SELECT lower("name") ${owned})
      )
      SELECT (SELECT count(*)::int FROM entry) AS "total",
             coalesce((SELECT jsonb_agg(row) FROM (
               SELECT * FROM entry ORDER BY "name", "assetId", "itemId"
               LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
             ) row), '[]') AS "rows"
    `;

    return result ?? { total: 0, rows: [] };
  }

  findAsset(userId: string, id: string) {
    return this.prisma.asset.findFirst({ where: { id, userId } });
  }

  createAsset(userId: string, { gameId, categoryId, name }: Named & { categoryId: string }) {
    return this.prisma.asset.create({ data: { userId, gameId, categoryId, name } });
  }

  updateAsset(userId: string, id: string, { name, categoryId }: UpdateAssetInput) {
    return this.prisma.asset.update({ where: { id, userId }, data: { name, categoryId } });
  }

  async deleteAsset(userId: string, id: string) {
    await this.prisma.asset.delete({ where: { id, userId } });
  }

  async hasTransactions(userId: string, where: { accountId?: string; serverId?: string; assetId?: string }) {
    return (await this.prisma.transaction.count({ where: { userId, ...where } })) > 0;
  }
}

function withCategory(entries: readonly NewEntry[], categories: { id: string; referenceId: string | null }[]) {
  const ids = new Map(categories.map(({ id, referenceId }) => [referenceId, id]));

  return entries.flatMap(({ categoryReferenceId, ...entry }) => {
    const id = ids.get(categoryReferenceId);

    return id ? [[entry, id] as const] : [];
  });
}

function identifier(table: LinkedTable): Prisma.Sql {
  return Prisma.raw(`"${table}"`);
}
