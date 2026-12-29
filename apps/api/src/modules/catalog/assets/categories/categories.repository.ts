import type { Prisma } from "@naji/database";
import type { CreateCategoryInput, UpdateCategoryInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../../shared/prisma/prisma.service.js";

@Injectable()
export class CategoriesRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, gameId: string | undefined) {
    return this.prisma.category.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  find(userId: string, id: string) {
    return this.prisma.category.findFirst({ where: { id, userId } });
  }

  async inGame(userId: string, id: string, gameId: string, db: Prisma.TransactionClient = this.prisma) {
    return (await db.category.findFirst({ where: { id, userId, gameId }, select: { id: true } })) !== null;
  }

  create(userId: string, { gameId, name, icon }: CreateCategoryInput) {
    return this.prisma.category.create({ data: { userId, gameId, name, icon } });
  }

  update(userId: string, id: string, { name, icon }: UpdateCategoryInput) {
    return this.prisma.category.update({ where: { id, userId }, data: { name, icon } });
  }

  async delete(userId: string, id: string) {
    await this.prisma.category.delete({ where: { id, userId } });
  }

  async moveAssetsAndDelete(tx: Prisma.TransactionClient, userId: string, id: string, moveTo: string) {
    await tx.asset.updateMany({ where: { userId, categoryId: id }, data: { categoryId: moveTo } });
    await tx.category.delete({ where: { id, userId } });
  }

  countAssets(userId: string, categoryId: string) {
    return this.prisma.asset.count({ where: { userId, categoryId } });
  }

  transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }
}
