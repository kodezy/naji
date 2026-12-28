import type { Prisma } from "@naji/database";
import type { UpdateServiceInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

export type NewService = { gameId: string; serviceCategoryId: string; name: string };

@Injectable()
export class ServicesRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, gameId: string | undefined) {
    return this.prisma.service.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  find(userId: string, id: string) {
    return this.prisma.service.findFirst({ where: { id, userId } });
  }

  create(tx: Prisma.TransactionClient, userId: string, { gameId, serviceCategoryId, name }: NewService) {
    return tx.service.create({ data: { userId, gameId, serviceCategoryId, name }, select: { id: true } });
  }

  update(userId: string, id: string, { name, serviceCategoryId }: UpdateServiceInput) {
    return this.prisma.service.update({ where: { id, userId }, data: { name, serviceCategoryId } });
  }

  async delete(userId: string, id: string) {
    await this.prisma.service.delete({ where: { id, userId } });
  }

  async hasTransactions(userId: string, serviceId: string) {
    return (await this.prisma.serviceDetail.count({ where: { userId, serviceId } })) > 0;
  }

  transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }
}
