import type { CreateTransactionInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { invalidReference, notFound } from "../../shared/http/app-error.js";
import { orNotFound } from "../../shared/http/or-not-found.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { CustomersService } from "../customers/customers.service.js";
import { TransactionsRepository, type Tx } from "./transactions.repository.js";

type CustomerInput = {
  customerId?: string;
  newCustomer?: NonNullable<CreateTransactionInput["newCustomer"]>;
};

export type GameScope = { userId: string; gameId: string };

@Injectable()
export class ReferenceResolver {
  constructor(
    @Inject(TransactionsRepository) private readonly transactions: TransactionsRepository,
    @Inject(CustomersService) private readonly customers: CustomersService,
  ) {}

  async game(tx: Tx, userId: string, gameId: string): Promise<GameScope> {
    if (!(await this.transactions.lockGameReference(tx, userId, gameId))) {
      throw notFound();
    }

    return { userId, gameId };
  }

  async account(tx: Tx, userId: string, gameId: string, id: string | undefined): Promise<string | null> {
    if (!id) {
      return null;
    }

    const account = await this.transactions.findAccount(tx, userId, id);

    return inGame(account, gameId, "accountId", "The account does not belong to the game");
  }

  async server(tx: Tx, userId: string, gameId: string, id: string | undefined): Promise<string | null> {
    if (!id) {
      return null;
    }

    const server = await this.transactions.findServer(tx, userId, id);

    return inGame(server, gameId, "serverId", "The server does not belong to the game");
  }

  async customer(tx: Tx, userId: string, input: CustomerInput): Promise<string | null> {
    const { newCustomer, customerId } = input;

    if (newCustomer) {
      return uniqueName(() => this.customers.register(tx, userId, newCustomer));
    }

    if (!customerId) {
      return null;
    }

    if (!(await this.transactions.lockCustomerReference(tx, userId, customerId))) {
      throw notFound();
    }

    return customerId;
  }
}

export function inGame(
  found: { id: string; gameId: string } | null,
  gameId: string,
  field: string,
  message: string,
): string {
  const row = orNotFound(found);

  if (row.gameId !== gameId) {
    throw invalidReference(message, { field });
  }

  return row.id;
}
