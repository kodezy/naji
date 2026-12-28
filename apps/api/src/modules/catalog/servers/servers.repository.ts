import type { Prisma } from "@naji/database";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

@Injectable()
export class ServersRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, gameId: string | undefined) {
    return this.prisma.server.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });
  }

  find(userId: string, id: string) {
    return this.prisma.server.findFirst({ where: { id, userId } });
  }

  create(userId: string, { gameId, name }: { gameId: string; name: string }) {
    return this.prisma.server.create({ data: { userId, gameId, name } });
  }

  update(userId: string, id: string, name: string) {
    return this.prisma.server.update({ where: { id, userId }, data: { name } });
  }

  async delete(userId: string, id: string) {
    await this.prisma.server.delete({ where: { id, userId } });
  }

  async hasTransactions(userId: string, serverId: string) {
    return (await this.prisma.transaction.count({ where: { userId, serverId } })) > 0;
  }

  transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }
}
