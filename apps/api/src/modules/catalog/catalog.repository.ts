import type { CreateAssetInput, CreateCategoryInput, UpdateAssetInput, UpdateCategoryInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../shared/prisma/prisma.service.js";

type Named = { gameId: string; name: string };

@Injectable()
export class CatalogRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  listGames(userId: string) {
    return this.prisma.game.findMany({ where: { userId }, orderBy: { name: "asc" } });
  }

  findGame(userId: string, id: string) {
    return this.prisma.game.findFirst({ where: { id, userId } });
  }

  async gameExists(userId: string, id: string) {
    return (await this.prisma.game.findFirst({ where: { id, userId }, select: { id: true } })) !== null;
  }

  createGame(userId: string, name: string, categories: readonly { name: string; icon: string }[]) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.game.create({ data: { userId, name } });

      await tx.category.createMany({
        data: categories.map((category) => ({ userId, gameId: created.id, ...category })),
      });

      return created;
    });
  }

  updateGame(userId: string, id: string, name: string | undefined) {
    return this.prisma.game.update({ where: { id, userId }, data: { name } });
  }

  async deleteGame(userId: string, id: string) {
    await this.prisma.game.delete({ where: { id, userId } });
  }

  async countGameContents(userId: string, gameId: string) {
    const [accounts, servers, assets] = await Promise.all([
      this.prisma.account.count({ where: { userId, gameId } }),
      this.prisma.server.count({ where: { userId, gameId } }),
      this.prisma.asset.count({ where: { userId, gameId } }),
    ]);

    return accounts + servers + assets;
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

  updateAccount(userId: string, id: string, name: string | undefined) {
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

  updateServer(userId: string, id: string, name: string | undefined) {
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

  async countCategoryAssets(userId: string, categoryId: string) {
    return this.prisma.asset.count({ where: { userId, categoryId } });
  }

  listAssets(userId: string, gameId: string | undefined, search: string | undefined) {
    return this.prisma.asset.findMany({
      where: { userId, gameId, name: search ? { contains: search, mode: "insensitive" } : undefined },
      orderBy: { name: "asc" },
    });
  }

  findAsset(userId: string, id: string) {
    return this.prisma.asset.findFirst({ where: { id, userId } });
  }

  createAsset(userId: string, { gameId, categoryId, name }: CreateAssetInput) {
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
