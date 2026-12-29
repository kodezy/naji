import type { Prisma } from "@naji/database";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const LINK_PREFIX = "user-deletion:";

@Injectable()
export class UserDeletionRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async replaceLink(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    const id = linkId(userId);

    await this.prisma.verification.upsert({
      where: { id },
      create: { id, identifier: id, value: tokenHash, expiresAt },
      update: { value: tokenHash, expiresAt },
    });
  }

  async lock(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
  }

  async spendLink(tx: Prisma.TransactionClient, userId: string, tokenHash: string): Promise<boolean> {
    const { count } = await tx.verification.deleteMany({
      where: { id: linkId(userId), value: tokenHash, expiresAt: { gt: new Date() } },
    });

    return count > 0;
  }

  async remove(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.verification.deleteMany({ where: { value: { contains: userId } } });
    await tx.user.delete({ where: { id: userId } });
  }
}

function linkId(userId: string): string {
  return `${LINK_PREFIX}${userId}`;
}
