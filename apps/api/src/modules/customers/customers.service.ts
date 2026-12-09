import {
  type CreateCustomerInput,
  type CustomersQuery,
  customersInUseDetailsSchema,
  type UpdateCustomerInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { AppError, inUse, notFound } from "../../shared/http/app-error.js";
import { dateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { toCustomer, toCustomerSummary } from "./customer.mapper.js";

const DUPLICATE_CUSTOMER = "A customer with this name already exists";

@Injectable()
export class CustomersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(userId: string, { q, from, to }: CustomersQuery) {
    const customers = await this.prisma.customer.findMany({
      where: { userId, name: q ? { contains: q, mode: "insensitive" } : undefined },
      orderBy: { name: "asc" },
    });

    return this.summarize(userId, customers, dateRange(from, to));
  }

  async get(userId: string, id: string) {
    const customer = await this.find(userId, id);
    const [summary] = await this.summarize(userId, [customer]);

    return summary ?? toCustomerSummary(customer, []);
  }

  async create(userId: string, input: CreateCustomerInput) {
    return toCustomer(
      await uniqueName(() => this.prisma.customer.create({ data: { userId, ...input } }), DUPLICATE_CUSTOMER),
    );
  }

  async update(userId: string, id: string, input: UpdateCustomerInput) {
    await this.find(userId, id);

    return toCustomer(
      await uniqueName(() => this.prisma.customer.update({ where: { id }, data: input }), DUPLICATE_CUSTOMER),
    );
  }

  async remove(userId: string, id: string) {
    await this.find(userId, id);

    if ((await this.prisma.transaction.count({ where: { userId, customerId: id } })) > 0) {
      throw inUse("The customer has transactions");
    }

    await this.prisma.customer.delete({ where: { id } });
  }

  async removeMany(userId: string, ids: string[]) {
    await this.prisma.$transaction(async (tx) => {
      const owned = await tx.customer.count({ where: { userId, id: { in: ids } } });

      if (owned !== ids.length) {
        throw notFound();
      }

      const used = await tx.transaction.groupBy({
        by: ["customerId"],
        where: { userId, customerId: { in: ids } },
      });

      if (used.length > 0) {
        throw new AppError(
          409,
          "IN_USE",
          "Some customers have transactions",
          customersInUseDetailsSchema.parse({
            customerIds: used.flatMap(({ customerId }) => (customerId ? [customerId] : [])),
          }),
        );
      }

      await tx.customer.deleteMany({ where: { userId, id: { in: ids } } });
    });
  }

  private async summarize(
    userId: string,
    customers: { id: string; name: string; phone: string | null }[],
    period?: ReturnType<typeof dateRange>,
  ) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["customerId", "type"],
      where: { userId, customerId: { in: customers.map(({ id }) => id) }, occurredOn: period },
      _count: { _all: true },
      _sum: { total: true, profit: true },
      _max: { occurredOn: true },
    });

    return customers.map((customer) =>
      toCustomerSummary(
        customer,
        groups
          .filter(({ customerId }) => customerId === customer.id)
          .map((group) => ({
            type: group.type,
            count: group._count._all,
            total: group._sum.total,
            profit: group._sum.profit,
            lastOn: group._max.occurredOn,
          })),
      ),
    );
  }

  private async find(userId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, userId } });

    if (!customer) {
      throw notFound();
    }

    return customer;
  }
}
