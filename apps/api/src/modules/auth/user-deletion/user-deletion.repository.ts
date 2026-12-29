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
}

function linkId(userId: string): string {
  return `${LINK_PREFIX}${userId}`;
}
