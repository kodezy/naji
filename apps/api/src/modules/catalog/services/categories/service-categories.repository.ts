import type { Prisma } from "@naji/database";
import type { CreateServiceCategoryInput, UpdateServiceCategoryInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../../shared/prisma/prisma.service.js";

@Injectable()
export class ServiceCategoriesRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, gameId: string | undefined) {
    return this.prisma.serviceCategory.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  find(userId: string, id: string) {
    return this.prisma.serviceCategory.findFirst({ where: { id, userId } });
  }

  async inGame(userId: string, id: string, gameId: string, db: Prisma.TransactionClient = this.prisma) {
    return (await db.serviceCategory.findFirst({ where: { id, userId, gameId }, select: { id: true } })) !== null;
  }

  create(userId: string, { gameId, name, icon }: CreateServiceCategoryInput) {
    return this.prisma.serviceCategory.create({ data: { userId, gameId, name, icon } });
  }

  update(userId: string, id: string, { name, icon }: UpdateServiceCategoryInput) {
    return this.prisma.serviceCategory.update({ where: { id, userId }, data: { name, icon } });
  }

  async delete(userId: string, id: string) {
    await this.prisma.serviceCategory.delete({ where: { id, userId } });
  }

  async moveServicesAndDelete(tx: Prisma.TransactionClient, userId: string, id: string, moveTo: string) {
    await tx.service.updateMany({ where: { userId, serviceCategoryId: id }, data: { serviceCategoryId: moveTo } });
    await tx.serviceCategory.delete({ where: { id, userId } });
  }

  countServices(userId: string, serviceCategoryId: string) {
    return this.prisma.service.count({ where: { userId, serviceCategoryId } });
  }

  transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }
}
