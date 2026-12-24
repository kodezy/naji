import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../../shared/prisma/prisma.service.js";

@Injectable()
export class ConnectionsRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  listConsents(userId: string) {
    return this.prisma.oauthConsent.findMany({
      where: { userId },
      select: {
        clientId: true,
        scopes: true,
        createdAt: true,
        updatedAt: true,
        oauthClient: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });
  }

  async revoke(userId: string, clientId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.oauthConsent.deleteMany({ where: { userId, clientId } });

      await tx.oauthRefreshToken.deleteMany({ where: { userId, clientId } });
      await tx.oauthAccessToken.deleteMany({ where: { userId, clientId } });

      return count > 0;
    });
  }

  async revokeAll(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.oauthConsent.deleteMany({ where: { userId } }),
      this.prisma.oauthRefreshToken.deleteMany({ where: { userId } }),
      this.prisma.oauthAccessToken.deleteMany({ where: { userId } }),
    ]);
  }
}
