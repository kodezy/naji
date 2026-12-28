import type { Prisma } from "@naji/database";
import type { UpdateAssetInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { containsText } from "../../../shared/prisma/contains.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

export type NewAsset = { gameId: string; categoryId: string; name: string };

@Injectable()
export class AssetsRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, gameId: string | undefined, search: string | undefined) {
    return this.prisma.asset.findMany({
      where: { userId, gameId, name: containsText(search) },
      orderBy: { name: "asc" },
    });
  }

  find(userId: string, id: string) {
    return this.prisma.asset.findFirst({ where: { id, userId } });
  }

  create(tx: Prisma.TransactionClient, userId: string, { gameId, categoryId, name }: NewAsset) {
    return tx.asset.create({ data: { userId, gameId, categoryId, name }, select: { id: true } });
  }

  update(userId: string, id: string, { name, categoryId }: UpdateAssetInput) {
    return this.prisma.asset.update({ where: { id, userId }, data: { name, categoryId } });
  }

  async delete(userId: string, id: string) {
    await this.prisma.asset.delete({ where: { id, userId } });
  }

  async hasTransactions(userId: string, assetId: string) {
    return (await this.prisma.transaction.count({ where: { userId, assetId } })) > 0;
  }

  transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }
}
