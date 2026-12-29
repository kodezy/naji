import type { Prisma } from "@naji/database";
import type { CreateCustomerInput, UpdateCustomerInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { containsText } from "../../shared/prisma/contains.js";
import type { DateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { recognizedRecords } from "../../shared/prisma/recognized.js";
import { tradeTotals } from "../../shared/prisma/trade-totals.js";

const WITH_COMMUNITIES = {
  communities: { select: { community: { select: { id: true, name: true, icon: true } } } },
} as const;

@Injectable()
export class CustomersRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, search?: string) {
    return this.prisma.customer.findMany({
      where: { userId, name: containsText(search) },
      include: WITH_COMMUNITIES,
      orderBy: { name: "asc" },
    });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.customer.findFirst({ where: { id, userId }, include: WITH_COMMUNITIES });
  }

  async create(tx: Prisma.TransactionClient, userId: string, { communityIds, ...data }: CreateCustomerInput) {
    if (communityIds && !(await this.ownsCommunities(tx, userId, communityIds))) {
      return null;
    }

    return tx.customer.create({
      data: { userId, ...data, communities: { create: memberships(userId, communityIds) } },
      select: { id: true },
    });
  }

  update(userId: string, id: string, { communityIds, ...data }: UpdateCustomerInput) {
    return this.prisma.$transaction(async (tx) => {
      if (communityIds && !(await this.ownsCommunities(tx, userId, communityIds))) {
        return null;
      }

      await tx.$queryRaw`
        SELECT "id" FROM "customer" WHERE "userId" = ${userId} AND "id" = ${id} FOR NO KEY UPDATE
      `;

      return tx.customer.update({
        where: { id, userId },
        data: {
          ...data,
          communities: communityIds
            ? { deleteMany: {}, createMany: { data: memberships(userId, communityIds), skipDuplicates: true } }
            : undefined,
        },
        include: WITH_COMMUNITIES,
      });
    });
  }

  transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }

  async lock(tx: Prisma.TransactionClient, userId: string, ids: string[]) {
    return tx.$queryRaw<{ id: string; name: string }[]>`
      SELECT "id", "name" FROM "customer"
      WHERE "userId" = ${userId} AND "id" = ANY(${ids}::text[])
      ORDER BY "id" FOR UPDATE
    `;
  }

  remove(tx: Prisma.TransactionClient, userId: string, ids: string[]) {
    return tx.customer.deleteMany({ where: { userId, id: { in: ids } } });
  }

  async deletionImpact(userId: string, ids: string[]) {
    const [customers, games] = await this.prisma.$transaction([
      this.prisma.customer.count({ where: { userId, id: { in: ids } } }),
      this.prisma.transaction.groupBy({
        by: ["gameId"],
        where: { userId, customerId: { in: ids } },
        _count: true,
      }),
    ]);

    return {
      customers,
      games: games.length,
      transactions: games.reduce((total, game) => total + game._count, 0),
    };
  }

  tradeTotals(userId: string, customerIds: string[], period?: DateRange) {
    return tradeTotals(this.prisma, userId, customerIds, period);
  }

  async activeIn(userId: string, customerIds: string[], period: DateRange | undefined) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["customerId"],
      where: { userId, AND: [recognizedRecords], customerId: { in: customerIds }, occurredOn: period },
    });

    return groups.flatMap(({ customerId }) => (customerId ? [customerId] : []));
  }

  private async ownsCommunities(tx: Prisma.TransactionClient, userId: string, ids: string[]) {
    return (await tx.community.count({ where: { userId, id: { in: ids } } })) === ids.length;
  }
}

function memberships(userId: string, communityIds: string[] = []) {
  return communityIds.map((communityId) => ({ userId, communityId }));
}
