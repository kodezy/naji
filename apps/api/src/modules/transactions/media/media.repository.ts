import type { Prisma } from "@naji/database";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

type Tx = Prisma.TransactionClient;

export type NewMedia = {
  id: string;
  userId: string;
  transactionId: string;
  position: number;
  storageKey: string;
  filename: string;
  mediaType: string;
  byteSize: number;
  uploadOperationId: string | null;
};

@Injectable()
export class TransactionMediaRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  transact<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }

  async transactionExists(userId: string, id: string) {
    return (await this.prisma.transaction.findFirst({ where: { id, userId }, select: { id: true } })) !== null;
  }

  async lockTransaction(tx: Tx, userId: string, id: string): Promise<boolean> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "transaction" WHERE "id" = ${id} AND "userId" = ${userId} FOR UPDATE
    `;

    return rows.length === 1;
  }

  findByOperation(tx: Tx, userId: string, transactionId: string, uploadOperationId: string) {
    return tx.transactionMedia.findFirst({ where: { userId, transactionId, uploadOperationId } });
  }

  async takenPositions(tx: Tx, userId: string, transactionId: string) {
    const taken = await tx.transactionMedia.findMany({ where: { transactionId, userId }, select: { position: true } });

    return taken.map(({ position }) => position);
  }

  create(tx: Tx, data: NewMedia) {
    return tx.transactionMedia.create({ data });
  }

  find(userId: string, transactionId: string, id: string) {
    return this.prisma.transactionMedia.findFirst({ where: { id, transactionId, userId } });
  }

  async remove(id: string) {
    await this.prisma.transactionMedia.delete({ where: { id } });
  }
}
