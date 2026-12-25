import { Prisma } from "@naji/database";
import { REFERENCE_SEARCH_LIMIT } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { CURRENCY_CATEGORY } from "./currency-category.js";

type ItemRow = {
  id: string;
  name: string;
  namePt: string | null;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
};

export type NamedKind = "server" | "category" | "serviceType" | "asset" | "service";

const ACTIVE = { retiredAt: null };

@Injectable()
export class ReferenceRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  listGames() {
    return this.prisma.referenceGame.findMany({
      where: { active: true, loadedAt: { not: null } },
      include: { _count: { select: { items: { where: ACTIVE }, servers: { where: ACTIVE } } } },
      orderBy: { name: "asc" },
    });
  }

  findGame(id: string) {
    return this.prisma.referenceGame.findUnique({ where: { id }, select: { active: true, loadedAt: true } });
  }

  findGameTemplate(id: string) {
    return this.prisma.referenceGame.findUnique({
      where: { id, active: true, loadedAt: { not: null } },
      select: {
        categories: { where: ACTIVE, orderBy: { name: "asc" } },
        items: { where: { ...ACTIVE, category: { kind: "ASSET", name: CURRENCY_CATEGORY } }, orderBy: { name: "asc" } },
        servers: { where: ACTIVE, orderBy: { name: "asc" } },
        services: { where: ACTIVE, orderBy: { name: "asc" } },
      },
    });
  }

  findServer(tx: Prisma.TransactionClient, gameId: string, id: string) {
    return tx.referenceServer.findUnique({ where: { id, gameId } });
  }

  findItem(tx: Prisma.TransactionClient, gameId: string, id: string) {
    return tx.referenceItem.findUnique({ where: { id, gameId }, include: { category: true } });
  }

  findService(tx: Prisma.TransactionClient, gameId: string, id: string) {
    return tx.referenceService.findUnique({ where: { id, gameId }, include: { category: true } });
  }

  findByNames(tx: Prisma.TransactionClient, gameId: string, kind: NamedKind, names: string[]) {
    return tx.$queryRaw<{ name: string; referenceId: string }[]>`
      SELECT DISTINCT typed."name", entry."id" AS "referenceId"
      FROM unnest(${names}::text[]) AS typed("name")
      JOIN (${activeNames(kind, gameId)}) entry ON lower(entry."name") = lower(trim(typed."name"))
    `;
  }

  listServers(gameId: string) {
    return this.prisma.referenceServer.findMany({
      where: { gameId, ...ACTIVE },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }

  listServices(gameId: string) {
    return this.prisma.referenceService.findMany({
      where: { gameId, ...ACTIVE },
      include: { category: true },
      orderBy: { name: "asc" },
    });
  }

  listItemsById(gameId: string, ids: string[]) {
    return this.prisma.referenceItem.findMany({
      where: { gameId, id: { in: ids }, ...ACTIVE },
      include: { category: true },
    });
  }

  activeItems(gameId: string, text: string): Prisma.Sql {
    return Prisma.sql`
      SELECT item."id", item."name", item."namePt" FROM "referenceItem" item
      WHERE item."gameId" = ${gameId} AND item."retiredAt" IS NULL AND ${hasWords(text)}
    `;
  }

  searchItems(gameId: string, text: string) {
    return this.prisma.$queryRaw<ItemRow[]>`
      SELECT item."id", item."name", item."namePt",
             category."id" AS "categoryId", category."name" AS "categoryName", category."icon" AS "categoryIcon"
      FROM "referenceItem" item
      JOIN "referenceCategory" category ON category."id" = item."categoryId"
      WHERE item."gameId" = ${gameId} AND item."retiredAt" IS NULL AND ${hasWords(text)}
      ORDER BY CASE
        WHEN item."searchText" LIKE ${`%\n${text}\n%`} THEN 0
        WHEN item."searchText" LIKE ${`%\n${text}%`} THEN 1
        WHEN item."searchText" LIKE ${`% ${text}%`} THEN 2
        ELSE 3
      END, item."name", item."sourceId"
      LIMIT ${REFERENCE_SEARCH_LIMIT}
    `;
  }
}

function hasWords(text: string): Prisma.Sql {
  return Prisma.join(
    text.split(" ").map((word) => Prisma.sql`item."searchText" LIKE ${`%${word}%`}`),
    " AND ",
  );
}

function activeNames(kind: NamedKind, gameId: string): Prisma.Sql {
  switch (kind) {
    case "server":
      return Prisma.sql`SELECT "id", "name" FROM "referenceServer" WHERE "gameId" = ${gameId} AND "retiredAt" IS NULL`;
    case "category":
      return activeCategoryNames("ASSET", gameId);
    case "serviceType":
      return activeCategoryNames("SERVICE", gameId);
    case "asset":
      return activeTranslatedNames("referenceItem", gameId);
    case "service":
      return activeTranslatedNames("referenceService", gameId);
  }
}

function activeCategoryNames(kind: "ASSET" | "SERVICE", gameId: string): Prisma.Sql {
  return Prisma.sql`
    SELECT "id", "name" FROM "referenceCategory"
    WHERE "gameId" = ${gameId} AND "kind" = ${kind}::"ReferenceKind" AND "retiredAt" IS NULL
  `;
}

function activeTranslatedNames(table: "referenceItem" | "referenceService", gameId: string): Prisma.Sql {
  const source = Prisma.raw(`"${table}"`);

  return Prisma.sql`
    SELECT "id", "name" FROM ${source} WHERE "gameId" = ${gameId} AND "retiredAt" IS NULL
    UNION ALL
    SELECT "id", "namePt" FROM ${source}
    WHERE "gameId" = ${gameId} AND "retiredAt" IS NULL AND "namePt" IS NOT NULL
  `;
}
