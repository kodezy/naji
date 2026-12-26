import { Prisma } from "@naji/database";
import { REFERENCE_PAGE_SIZE } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../shared/prisma/prisma.service.js";

type AssetRow = {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
};

const ACTIVE = { retiredAt: null };

@Injectable()
export class ReferenceRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  listGames() {
    return this.prisma.referenceGame.findMany({
      where: { active: true, loadedAt: { not: null } },
      orderBy: { name: "asc" },
    });
  }

  findGame(id: string) {
    return this.prisma.referenceGame.findUnique({ where: { id }, select: { active: true, loadedAt: true } });
  }

  findGameTemplate(id: string) {
    return this.prisma.referenceGame.findUnique({
      where: { id, active: true, loadedAt: { not: null } },
      select: { categories: { where: ACTIVE, orderBy: { name: "asc" } } },
    });
  }

  findServer(tx: Prisma.TransactionClient, gameId: string, id: string) {
    return tx.referenceServer.findUnique({ where: { id, gameId } });
  }

  findAsset(tx: Prisma.TransactionClient, gameId: string, id: string) {
    return tx.referenceAsset.findUnique({ where: { id, gameId }, include: { category: true } });
  }

  findService(tx: Prisma.TransactionClient, gameId: string, id: string) {
    return tx.referenceService.findUnique({ where: { id, gameId }, include: { category: true } });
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

  searchAssets(gameId: string, text: string | undefined, page: number) {
    return this.prisma.$queryRaw<AssetRow[]>`
      SELECT asset."id", asset."name",
             category."id" AS "categoryId", category."name" AS "categoryName", category."icon" AS "categoryIcon"
      FROM "referenceAsset" asset
      JOIN "referenceCategory" category ON category."id" = asset."categoryId"
      WHERE asset."gameId" = ${gameId} AND asset."retiredAt" IS NULL
        ${text ? Prisma.sql`AND ${hasWords(text)}` : Prisma.empty}
      ORDER BY ${text ? byRank(text) : Prisma.empty} asset."name", asset."sourceId"
      LIMIT ${REFERENCE_PAGE_SIZE + 1} OFFSET ${(page - 1) * REFERENCE_PAGE_SIZE}
    `;
  }
}

function hasWords(text: string): Prisma.Sql {
  return Prisma.join(
    text.split(" ").map((word) => Prisma.sql`asset."searchText" LIKE ${`%${word}%`}`),
    " AND ",
  );
}

function byRank(text: string): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN asset."searchText" LIKE ${`%\n${text}\n%`} THEN 0
    WHEN asset."searchText" LIKE ${`%\n${text}%`} THEN 1
    WHEN asset."searchText" LIKE ${`% ${text}%`} THEN 2
    ELSE 3
  END,`;
}
