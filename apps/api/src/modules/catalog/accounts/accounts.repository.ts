import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

@Injectable()
export class AccountsRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, gameId: string | undefined) {
    return this.prisma.account.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  find(userId: string, id: string) {
    return this.prisma.account.findFirst({ where: { id, userId } });
  }

  create(userId: string, { gameId, name }: { gameId: string; name: string }) {
    return this.prisma.account.create({ data: { userId, gameId, name } });
  }

  update(userId: string, id: string, name: string) {
    return this.prisma.account.update({ where: { id, userId }, data: { name } });
  }

  async delete(userId: string, id: string) {
    await this.prisma.account.delete({ where: { id, userId } });
  }

  async hasTransactions(userId: string, accountId: string) {
    return (await this.prisma.transaction.count({ where: { userId, accountId } })) > 0;
  }
}
