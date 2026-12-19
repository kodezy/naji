import type { Prisma } from "@naji/database";
import type { CreateCustomerInput, UpdateCustomerInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import type { dateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { recognizedRecords, recordType } from "../../shared/prisma/recognized.js";

type RemoveManyResult = { status: "removed" } | { status: "missing" } | { status: "in-use"; customerIds: string[] };

const WITH_COMMUNITIES = {
  communities: { select: { community: { select: { id: true, name: true, icon: true } } } },
} as const;

@Injectable()
export class CustomersRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, search?: string) {
    return this.prisma.customer.findMany({
      where: { userId, name: search ? { contains: search, mode: "insensitive" } : undefined },
      include: WITH_COMMUNITIES,
      orderBy: { name: "asc" },
    });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.customer.findFirst({ where: { id, userId }, include: WITH_COMMUNITIES });
  }

  create(userId: string, { communityIds, ...data }: CreateCustomerInput) {
    return this.prisma.$transaction(async (tx) => {
      if (communityIds && !(await this.ownsCommunities(tx, userId, communityIds))) {
        return null;
      }

      return tx.customer.create({
        data: { userId, ...data, communities: { create: memberships(userId, communityIds) } },
        include: WITH_COMMUNITIES,
      });
    });
  }

  update(userId: string, id: string, { communityIds, ...data }: UpdateCustomerInput) {
    return this.prisma.$transaction(async (tx) => {
      if (communityIds && !(await this.ownsCommunities(tx, userId, communityIds))) {
        return null;
      }

      return tx.customer.update({
        where: { id, userId },
        data: {
          ...data,
          communities: communityIds ? { deleteMany: {}, create: memberships(userId, communityIds) } : undefined,
        },
        include: WITH_COMMUNITIES,
      });
    });
  }

  async remove(userId: string, id: string) {
    await this.prisma.customer.delete({ where: { id, userId } });
  }

  async hasTransactions(userId: string, id: string) {
    return (await this.prisma.transaction.count({ where: { userId, customerId: id } })) > 0;
  }

  async tradeTotals(userId: string, customerIds: string[], period?: ReturnType<typeof dateRange>) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["customerId", "type"],
      where: { userId, AND: [recognizedRecords], customerId: { in: customerIds }, occurredOn: period },
      _count: { _all: true },
      _sum: { total: true, profit: true },
      _max: { occurredOn: true },
    });

    return groups.map((group) => ({
      customerId: group.customerId,
      type: recordType(group.type),
      count: group._count._all,
      total: group._sum.total,
      profit: group._sum.profit,
      lastOn: group._max.occurredOn,
    }));
  }

  async activeIn(userId: string, customerIds: string[], period: ReturnType<typeof dateRange>) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["customerId"],
      where: { userId, AND: [recognizedRecords], customerId: { in: customerIds }, occurredOn: period },
    });

    return groups.flatMap(({ customerId }) => (customerId ? [customerId] : []));
  }

  private async ownsCommunities(tx: Prisma.TransactionClient, userId: string, ids: string[]) {
    return (await tx.community.count({ where: { userId, id: { in: ids } } })) === ids.length;
  }

  removeMany(userId: string, ids: string[]): Promise<RemoveManyResult> {
    return this.prisma.$transaction(async (tx) => {
      if ((await tx.customer.count({ where: { userId, id: { in: ids } } })) !== ids.length) {
        return { status: "missing" };
      }

      const used = await tx.transaction.groupBy({
        by: ["customerId"],
        where: { userId, customerId: { in: ids } },
      });

      if (used.length > 0) {
        return { status: "in-use", customerIds: used.flatMap(({ customerId }) => (customerId ? [customerId] : [])) };
      }

      await tx.customer.deleteMany({ where: { userId, id: { in: ids } } });

      return { status: "removed" };
    });
  }
}

function memberships(userId: string, communityIds: string[] = []) {
  return communityIds.map((communityId) => ({ userId, communityId }));
}
