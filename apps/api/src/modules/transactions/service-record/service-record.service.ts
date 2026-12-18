import type { CreateServiceTransactionInput, TransactionDto, UpdateServiceTransactionInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { fromIsoDateTime } from "../../../shared/date/iso-date.js";
import { fieldError, invalidReference, notFound } from "../../../shared/http/app-error.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { toTransactionDto } from "../transaction.mapper.js";
import { TransactionsRepository, type Tx } from "../transactions.repository.js";
import { serviceAmounts } from "./service-pricing.js";
import { ServiceRecordRepository, type ServiceRow } from "./service-record.repository.js";

type ServiceInput = CreateServiceTransactionInput | UpdateServiceTransactionInput;

@Injectable()
export class ServiceRecordService {
  constructor(
    @Inject(ServiceRecordRepository) private readonly services: ServiceRecordRepository,
    @Inject(TransactionsRepository) private readonly transactions: TransactionsRepository,
  ) {}

  async create(tx: Tx, userId: string, input: CreateServiceTransactionInput): Promise<TransactionDto> {
    const row = await this.resolve(tx, userId, input);
    const created = await this.services.create(tx, userId, row);

    return toTransactionDto(created);
  }

  async update(tx: Tx, userId: string, id: string, input: UpdateServiceTransactionInput): Promise<TransactionDto> {
    const row = await this.resolve(tx, userId, input);
    const updated = await this.services.update(tx, id, row);

    return toTransactionDto(updated);
  }

  private async resolve(tx: Tx, userId: string, input: ServiceInput): Promise<ServiceRow> {
    const game = owned(await this.services.findGame(tx, userId, input.gameId));
    const serviceId = await this.service(tx, userId, game.id, input);
    const accountId = await this.place(tx, userId, game.id, input.accountId, "account");
    const serverId = await this.place(tx, userId, game.id, input.serverId, "server");
    const customerId = await this.customer(tx, userId, input);
    const { recognized } = serviceAmounts(input);
    const startedAt = fromIsoDateTime(input.startedAt);

    return {
      gameId: game.id,
      accountId,
      serverId,
      customerId,
      serviceId,
      status: input.status,
      pricing: input.pricing,
      price: input.price,
      billableMinutes: input.billableMinutes ?? null,
      startedAt,
      completedAt: input.completedAt ? fromIsoDateTime(input.completedAt) : null,
      description: input.description || null,
      total: recognized?.toFixed(2) ?? null,
    };
  }

  private async service(tx: Tx, userId: string, gameId: string, input: ServiceInput): Promise<string> {
    if ("newService" in input && input.newService) {
      const { newService } = input;
      const serviceType = owned(await this.services.findServiceType(tx, userId, newService.serviceTypeId));

      this.requireSameGame(
        serviceType.gameId,
        gameId,
        "serviceTypeId",
        "The service category does not belong to the game",
      );

      const created = await uniqueName(
        () => this.services.createService(tx, userId, gameId, serviceType.id, newService.name),
        undefined,
        { field: "serviceId" },
      );

      return created.id;
    }

    if (!input.serviceId) {
      throw fieldError("serviceId", "Choose a service");
    }

    const found = owned(await this.services.findService(tx, userId, input.serviceId));

    this.requireSameGame(found.gameId, gameId, "serviceId", "The service does not belong to the game");

    return found.id;
  }

  private async place(
    tx: Tx,
    userId: string,
    gameId: string,
    id: string | undefined,
    kind: "account" | "server",
  ): Promise<string | null> {
    if (!id) {
      return null;
    }

    const found = owned(
      kind === "account"
        ? await this.services.findAccount(tx, userId, id)
        : await this.services.findServer(tx, userId, id),
    );

    this.requireSameGame(found.gameId, gameId, `${kind}Id`, `The ${kind} does not belong to the game`);

    return found.id;
  }

  private async customer(tx: Tx, userId: string, input: ServiceInput): Promise<string | null> {
    if ("newCustomer" in input && input.newCustomer) {
      const { newCustomer } = input;
      const customer = await uniqueName(() => this.transactions.createCustomer(tx, userId, newCustomer));

      return customer.id;
    }

    if (!input.customerId) {
      return null;
    }

    if (!(await this.services.customerExists(tx, userId, input.customerId))) {
      throw notFound();
    }

    return input.customerId;
  }

  private requireSameGame(actual: string, expected: string, field: string, message: string) {
    if (actual !== expected) {
      throw invalidReference(message, { field });
    }
  }
}

function owned<T>(row: T | null): T {
  if (!row) {
    throw notFound();
  }

  return row;
}
