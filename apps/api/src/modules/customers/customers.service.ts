import type { CreateCustomerInput, CustomersQuery, UpdateCustomerInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { AppError } from "../../shared/http/app-error.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { isUniqueViolation } from "../../shared/prisma/unique-violation.js";
import { toCustomer } from "./customer.mapper.js";

@Injectable()
export class CustomersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(userId: string, { q }: CustomersQuery) {
    const customers = await this.prisma.customer.findMany({
      where: { userId, name: q ? { contains: q, mode: "insensitive" } : undefined },
      orderBy: { name: "asc" },
    });

    return customers.map(toCustomer);
  }

  async get(userId: string, id: string) {
    return toCustomer(await this.find(userId, id));
  }

  async create(userId: string, input: CreateCustomerInput) {
    return toCustomer(await this.unique(() => this.prisma.customer.create({ data: { userId, ...input } })));
  }

  async update(userId: string, id: string, input: UpdateCustomerInput) {
    await this.find(userId, id);

    return toCustomer(await this.unique(() => this.prisma.customer.update({ where: { id }, data: input })));
  }

  async remove(userId: string, id: string) {
    await this.find(userId, id);

    if ((await this.prisma.transaction.count({ where: { customerId: id } })) > 0) {
      throw new AppError(409, "IN_USE", "The customer has transactions");
    }

    await this.prisma.customer.delete({ where: { id } });
  }

  private async find(userId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, userId } });

    if (!customer) {
      throw new AppError(404, "NOT_FOUND", "Resource not found");
    }

    return customer;
  }

  private async unique<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, "DUPLICATE_NAME", "A customer with this name already exists");
      }

      throw error;
    }
  }
}
