import type { Prisma } from "@naji/database";
import type { CreateCommunityInput, UpdateCommunityInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { containsText } from "../../shared/prisma/contains.js";
import type { DateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { tradeTotals } from "../../shared/prisma/trade-totals.js";

const WITH_MEMBERS = {
  members: { select: { customer: { select: { id: true, name: true } } } },
} as const;

@Injectable()
export class CommunitiesRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, search?: string) {
    return this.prisma.community.findMany({
      where: { userId, name: containsText(search) },
      include: WITH_MEMBERS,
      orderBy: { name: "asc" },
    });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.community.findFirst({ where: { id, userId }, include: WITH_MEMBERS });
  }

  create(userId: string, { customerIds, ...data }: CreateCommunityInput) {
    return this.prisma.$transaction(async (tx) => {
      if (customerIds && !(await this.ownsCustomers(tx, userId, customerIds))) {
        return null;
      }

      return tx.community.create({
        data: { userId, ...data, members: { create: memberships(userId, customerIds) } },
        include: WITH_MEMBERS,
      });
    });
  }

  update(userId: string, id: string, { customerIds, ...data }: UpdateCommunityInput) {
    return this.prisma.$transaction(async (tx) => {
      if (customerIds && !(await this.ownsCustomers(tx, userId, customerIds))) {
        return null;
      }

      await tx.$queryRaw`
        SELECT "id" FROM "community" WHERE "userId" = ${userId} AND "id" = ${id} FOR NO KEY UPDATE
      `;

      return tx.community.update({
        where: { id, userId },
        data: {
          ...data,
          members: customerIds
            ? { deleteMany: {}, createMany: { data: memberships(userId, customerIds), skipDuplicates: true } }
            : undefined,
        },
        include: WITH_MEMBERS,
      });
    });
  }

  async remove(userId: string, id: string) {
    await this.prisma.community.delete({ where: { id, userId } });
  }

  tradeTotals(userId: string, customerIds: string[], period?: DateRange) {
    return tradeTotals(this.prisma, userId, customerIds, period);
  }

  private async ownsCustomers(tx: Prisma.TransactionClient, userId: string, ids: string[]) {
    return (await tx.customer.count({ where: { userId, id: { in: ids } } })) === ids.length;
  }
}

function memberships(userId: string, customerIds: string[] = []) {
  return customerIds.map((customerId) => ({ userId, customerId }));
}
