import {
  type CreateCustomerInput,
  type CustomersOverview,
  type CustomersQuery,
  customersInUseDetailsSchema,
  type UpdateCustomerInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse, invalidReference, notFound } from "../../shared/http/app-error.js";
import { dateRange } from "../../shared/prisma/date-range.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { toCustomer, toCustomerSummary } from "./customer.mapper.js";
import { CustomersRepository } from "./customers.repository.js";

const DUPLICATE_CUSTOMER = "A customer with this name already exists";
const MISSING_COMMUNITY = "A community does not exist";

@Injectable()
export class CustomersService {
  constructor(@Inject(CustomersRepository) private readonly customers: CustomersRepository) {}

  async list(userId: string, { q, from, to }: CustomersQuery) {
    return this.summarize(userId, await this.customers.list(userId, q), dateRange(from, to));
  }

  async overview(userId: string, { q, from, to }: CustomersQuery): Promise<CustomersOverview> {
    const customers = await this.customers.list(userId, q);
    const active = await this.customers.activeIn(
      userId,
      customers.map(({ id }) => id),
      dateRange(from, to),
    );

    return { active: active.length };
  }

  async get(userId: string, id: string) {
    const customer = await this.find(userId, id);
    const [summary] = await this.summarize(userId, [customer]);

    return summary ?? toCustomerSummary(customer, []);
  }

  async create(userId: string, input: CreateCustomerInput) {
    const customer = await uniqueName(() => this.customers.create(userId, input), DUPLICATE_CUSTOMER);

    if (!customer) {
      throw invalidReference(MISSING_COMMUNITY);
    }

    return toCustomer(customer);
  }

  async update(userId: string, id: string, input: UpdateCustomerInput) {
    await this.find(userId, id);

    const customer = await uniqueName(() => this.customers.update(userId, id, input), DUPLICATE_CUSTOMER);

    if (!customer) {
      throw invalidReference(MISSING_COMMUNITY);
    }

    return toCustomer(customer);
  }

  async remove(userId: string, id: string) {
    await this.find(userId, id);

    if (await this.customers.hasTransactions(userId, id)) {
      throw inUse("The customer has transactions");
    }

    await this.customers.remove(userId, id);
  }

  async removeMany(userId: string, ids: string[]) {
    const result = await this.customers.removeMany(userId, ids);

    if (result.status === "missing") {
      throw notFound();
    }

    if (result.status === "in-use") {
      throw inUse(
        "Some customers have transactions",
        customersInUseDetailsSchema.parse({ customerIds: result.customerIds }),
      );
    }
  }

  private async summarize(
    userId: string,
    customers: Parameters<typeof toCustomerSummary>[0][],
    period?: ReturnType<typeof dateRange>,
  ) {
    const totals = await this.customers.tradeTotals(
      userId,
      customers.map(({ id }) => id),
      period,
    );

    return customers.map((customer) =>
      toCustomerSummary(
        customer,
        totals
          .filter(({ customerId }) => customerId === customer.id)
          .map(({ type, count, total, profit, lastOn }) => ({ type, count, total, profit, lastOn })),
      ),
    );
  }

  private async find(userId: string, id: string) {
    const customer = await this.customers.findOwned(userId, id);

    if (!customer) {
      throw notFound();
    }

    return customer;
  }
}
