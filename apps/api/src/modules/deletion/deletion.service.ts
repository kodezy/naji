import type { DeleteCustomerWithTransactionsInput, DeleteGameWithRecordsInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { UserDeletionService } from "../auth/user-deletion/user-deletion.service.js";
import { GamesService } from "../catalog/games/games.service.js";
import { CustomersService } from "../customers/customers.service.js";
import { TransactionMediaService } from "../transactions/media/transaction-media.service.js";
import { TransactionsService } from "../transactions/transactions.service.js";

const USER_DELETION_TIMEOUT_MS = 60_000;

@Injectable()
export class DeletionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(UserDeletionService) private readonly users: UserDeletionService,
    @Inject(GamesService) private readonly games: GamesService,
    @Inject(CustomersService) private readonly customers: CustomersService,
    @Inject(TransactionsService) private readonly transactions: TransactionsService,
    @Inject(TransactionMediaService) private readonly media: TransactionMediaService,
  ) {}

  async deleteGame(userId: string, id: string, input: DeleteGameWithRecordsInput): Promise<void> {
    const keys = await this.prisma.$transaction(async (tx) => {
      await this.games.lockForDeletion(tx, userId, id, input);
      await this.transactions.lockStocksOfGame(tx, userId, id);

      const keys = await this.transactions.removeForGame(tx, userId, id, input.transactions);

      await this.games.deleteWithContents(tx, userId, id);

      return keys;
    });

    await this.media.discard(keys);
  }

  async deleteCustomer(
    userId: string,
    id: string,
    { name, ...impact }: DeleteCustomerWithTransactionsInput,
  ): Promise<void> {
    const keys = await this.prisma.$transaction(async (tx) => {
      await this.customers.lockForRemoval(tx, userId, id, name);

      const keys = await this.transactions.removeForCustomer(tx, userId, id, impact);

      await this.customers.remove(tx, userId, id);

      return keys;
    });

    await this.media.discard(keys);
  }

  async deleteUser(userId: string, token: string): Promise<void> {
    const keys = await this.prisma.$transaction(
      async (tx) => {
        await this.users.lockForDeletion(tx, userId, token);

        const keys = await this.transactions.removeForUser(tx, userId);

        await this.games.deleteAllWithContents(tx, userId);
        await this.users.remove(tx, userId);

        return keys;
      },
      { timeout: USER_DELETION_TIMEOUT_MS },
    );

    await this.media.discard(keys);
  }
}
