import type { Prisma } from "@naji/database";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

type NewCategory = { name: string; icon: string; referenceId?: string };

type NewGame = {
  name: string;
  referenceId?: string;
  categories: readonly NewCategory[];
  serviceCategories: readonly NewCategory[];
};

@Injectable()
export class GamesRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.game.findMany({ where: { userId }, orderBy: { name: "asc" } });
  }

  find(userId: string, id: string, db: Prisma.TransactionClient = this.prisma) {
    return db.game.findFirst({ where: { id, userId } });
  }

  async exists(userId: string, id: string) {
    return (await this.prisma.game.findFirst({ where: { id, userId }, select: { id: true } })) !== null;
  }

  create(userId: string, { name, referenceId, categories, serviceCategories }: NewGame) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.game.create({ data: { userId, name, referenceId } });
      const scope = { userId, gameId: created.id };

      await tx.category.createMany({ data: categories.map((category) => ({ ...scope, ...category })) });
      await tx.serviceCategory.createMany({ data: serviceCategories.map((category) => ({ ...scope, ...category })) });

      return created;
    });
  }

  update(userId: string, id: string, name: string) {
    return this.prisma.game.update({ where: { id, userId }, data: { name } });
  }

  async delete(userId: string, id: string) {
    await this.prisma.game.delete({ where: { id, userId } });
  }

  async contents(userId: string, gameId: string, db: Prisma.TransactionClient | PrismaService = this.prisma) {
    const [accounts, servers, assets, services, transactions] = await Promise.all([
      db.account.count({ where: { userId, gameId } }),
      db.server.count({ where: { userId, gameId } }),
      db.asset.count({ where: { userId, gameId } }),
      db.service.count({ where: { userId, gameId } }),
      db.transaction.count({ where: { userId, gameId } }),
    ]);

    return { accounts, servers, assets, services, transactions };
  }

  async lock(tx: Prisma.TransactionClient, userId: string, id: string) {
    const [game] = await tx.$queryRaw<{ id: string; name: string }[]>`
      SELECT "id", "name" FROM "game" WHERE "userId" = ${userId} AND "id" = ${id} FOR UPDATE
    `;

    return game;
  }

  async deleteWithContents(tx: Prisma.TransactionClient, userId: string, gameId: string) {
    await tx.service.deleteMany({ where: { userId, gameId } });
    await tx.asset.deleteMany({ where: { userId, gameId } });
    await tx.account.deleteMany({ where: { userId, gameId } });
    await tx.server.deleteMany({ where: { userId, gameId } });
    await tx.game.delete({ where: { id: gameId, userId } });
  }

  async deleteAllWithContents(tx: Prisma.TransactionClient, userId: string) {
    await tx.service.deleteMany({ where: { userId } });
    await tx.asset.deleteMany({ where: { userId } });
    await tx.account.deleteMany({ where: { userId } });
    await tx.server.deleteMany({ where: { userId } });
    await tx.game.deleteMany({ where: { userId } });
  }
}
