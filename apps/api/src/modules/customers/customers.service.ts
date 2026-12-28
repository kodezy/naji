import type { Prisma } from "@naji/database";
import type {
  CreateCustomerInput,
  CustomerDeletionImpact,
  CustomersOverview,
  CustomersQuery,
  UpdateCustomerInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { conflict, invalidReference, notFound } from "../../shared/http/app-error.js";
import { orNotFound } from "../../shared/http/or-not-found.js";
import { type DateRange, dateRange } from "../../shared/prisma/date-range.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { type CustomerRow, toCustomer, toCustomerSummary } from "./customer.mapper.js";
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
    const id = await uniqueName(
      () => this.customers.transact((tx) => this.register(tx, userId, input)),
      DUPLICATE_CUSTOMER,
    );

    return toCustomer(await this.find(userId, id));
  }

  async register(tx: Prisma.TransactionClient, userId: string, input: CreateCustomerInput): Promise<string> {
    const customer = await this.customers.create(tx, userId, input);

    if (!customer) {
      throw invalidReference(MISSING_COMMUNITY);
    }

    return customer.id;
  }

  async update(userId: string, id: string, input: UpdateCustomerInput) {
    await this.find(userId, id);

    const customer = await uniqueName(() => this.customers.update(userId, id, input), DUPLICATE_CUSTOMER);

    if (!customer) {
      throw invalidReference(MISSING_COMMUNITY);
    }

    return toCustomer(customer);
  }

  async deletionImpact(userId: string, ids: string[]): Promise<CustomerDeletionImpact> {
    const { customers, games, transactions } = await this.customers.deletionImpact(userId, ids);

    if (customers !== ids.length) {
      throw notFound();
    }

    return { games, transactions };
  }

  async removeMany(userId: string, ids: string[]) {
    await this.customers.transact(async (tx) => {
      if ((await this.customers.lock(tx, userId, ids)).length !== ids.length) {
        throw notFound();
      }

      await this.customers.remove(tx, userId, ids);
    });
  }

  async lockForRemoval(tx: Prisma.TransactionClient, userId: string, id: string, name: string) {
    const customer = orNotFound((await this.customers.lock(tx, userId, [id]))[0]);

    if (customer.name !== name) {
      throw conflict("The customer name changed. Open the dialog again to confirm the current name");
    }
  }

  async remove(tx: Prisma.TransactionClient, userId: string, id: string) {
    await this.customers.remove(tx, userId, [id]);
  }

  private async summarize(userId: string, customers: CustomerRow[], period?: DateRange) {
    const totals = await this.customers.tradeTotals(
      userId,
      customers.map(({ id }) => id),
      period,
    );

    return customers.map((customer) =>
      toCustomerSummary(
        customer,
        totals.filter(({ customerId }) => customerId === customer.id),
      ),
    );
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.customers.findOwned(userId, id));
  }
}
