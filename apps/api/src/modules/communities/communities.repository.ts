import type { Prisma } from "@naji/database";
import type { CreateCommunityInput, UpdateCommunityInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import type { dateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { recognizedRecords, recordType } from "../../shared/prisma/recognized.js";

const WITH_MEMBERS = {
  members: { select: { customer: { select: { id: true, name: true } } } },
} as const;

@Injectable()
export class CommunitiesRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, search?: string) {
    return this.prisma.community.findMany({
      where: { userId, name: search ? { contains: search, mode: "insensitive" } : undefined },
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

      return tx.community.update({
        where: { id, userId },
        data: {
          ...data,
          members: customerIds ? { deleteMany: {}, create: memberships(userId, customerIds) } : undefined,
        },
        include: WITH_MEMBERS,
      });
    });
  }

  async remove(userId: string, id: string) {
    await this.prisma.community.delete({ where: { id, userId } });
  }

  private async ownsCustomers(tx: Prisma.TransactionClient, userId: string, ids: string[]) {
    return (await tx.customer.count({ where: { userId, id: { in: ids } } })) === ids.length;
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
}

function memberships(userId: string, customerIds: string[] = []) {
  return customerIds.map((customerId) => ({ userId, customerId }));
}
