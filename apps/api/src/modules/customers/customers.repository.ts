import type { CreateCustomerInput, UpdateCustomerInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import type { dateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";

type RemoveManyResult = { status: "removed" } | { status: "missing" } | { status: "in-use"; customerIds: string[] };

@Injectable()
export class CustomersRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(userId: string, search?: string) {
    return this.prisma.customer.findMany({
      where: { userId, name: search ? { contains: search, mode: "insensitive" } : undefined },
      orderBy: { name: "asc" },
    });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.customer.findFirst({ where: { id, userId } });
  }

  create(userId: string, input: CreateCustomerInput) {
    return this.prisma.customer.create({ data: { userId, ...input } });
  }

  update(userId: string, id: string, input: UpdateCustomerInput) {
    return this.prisma.customer.update({ where: { id, userId }, data: input });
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
      where: { userId, customerId: { in: customerIds }, occurredOn: period },
      _count: { _all: true },
      _sum: { total: true, profit: true },
      _max: { occurredOn: true },
    });

    return groups.map((group) => ({
      customerId: group.customerId,
      type: group.type,
      count: group._count._all,
      total: group._sum.total,
      profit: group._sum.profit,
      lastOn: group._max.occurredOn,
    }));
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
