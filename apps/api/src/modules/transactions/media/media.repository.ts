import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

@Injectable()
export class TransactionMediaRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async transactionExists(userId: string, id: string) {
    return (await this.prisma.transaction.findFirst({ where: { id, userId }, select: { id: true } })) !== null;
  }

  async takenPositions(userId: string, transactionId: string) {
    const taken = await this.prisma.transactionMedia.findMany({
      where: { transactionId, userId },
      select: { position: true },
    });

    return taken.map(({ position }) => position);
  }

  async create(data: { id: string; userId: string; transactionId: string; position: number; storageKey: string }) {
    await this.prisma.transactionMedia.create({ data });
  }

  find(userId: string, transactionId: string, id: string) {
    return this.prisma.transactionMedia.findFirst({ where: { id, transactionId, userId } });
  }

  async remove(id: string) {
    await this.prisma.transactionMedia.delete({ where: { id } });
  }
}
