import type { CreateTransactionInput, ReferenceInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { invalidReference, notFound } from "../../shared/http/app-error.js";
import { ensureServer, type FirstUseScope } from "../../shared/prisma/first-use.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../reference/reference.service.js";
import { TransactionsRepository, type Tx } from "./transactions.repository.js";

type CustomerInput = {
  customerId?: string;
  newCustomer?: NonNullable<CreateTransactionInput["newCustomer"]>;
};

type ServerInput = { serverId?: string; newServer?: ReferenceInput };

@Injectable()
export class ReferenceResolver {
  constructor(
    @Inject(TransactionsRepository) private readonly transactions: TransactionsRepository,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
  ) {}

  async game(tx: Tx, userId: string, gameId: string): Promise<FirstUseScope> {
    const game = await this.transactions.findGame(tx, userId, gameId);

    if (!game) {
      throw notFound();
    }

    return { userId, gameId: game.id, referenceGameId: game.referenceId };
  }

  async account(tx: Tx, userId: string, gameId: string, id: string | undefined): Promise<string | null> {
    if (!id) {
      return null;
    }

    const account = await this.transactions.findAccount(tx, userId, id);

    return inGame(account, gameId, "accountId", "The account does not belong to the game");
  }

  async server(tx: Tx, scope: FirstUseScope, { serverId: id, newServer }: ServerInput): Promise<string | null> {
    const { userId, gameId, referenceGameId } = scope;

    if (newServer) {
      const entry = await this.reference.resolveServer(tx, referenceGameId, newServer, "serverId");

      return ensureServer(tx, scope, entry);
    }

    if (!id) {
      return null;
    }

    const server = await this.transactions.findServer(tx, userId, id);

    return inGame(server, gameId, "serverId", "The server does not belong to the game");
  }

  async customer(tx: Tx, userId: string, input: CustomerInput): Promise<string | null> {
    const { newCustomer, customerId } = input;

    if (newCustomer) {
      const customer = await uniqueName(() => this.transactions.createCustomer(tx, userId, newCustomer));

      return customer.id;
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
  if (!found) {
    throw notFound();
  }

  if (found.gameId !== gameId) {
    throw invalidReference(message, { field });
  }

  return found.id;
}
