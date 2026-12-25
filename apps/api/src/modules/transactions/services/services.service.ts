import type { CreateServiceTransactionInput, TransactionDto, UpdateServiceTransactionInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { fromIsoDateTime } from "../../../shared/date/iso-date.js";
import { fieldError } from "../../../shared/http/app-error.js";
import { ensureService, type FirstUseScope } from "../../../shared/prisma/first-use.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../../reference/reference.service.js";
import { inGame, ReferenceResolver } from "../references.js";
import { toTransactionDto } from "../transaction.mapper.js";
import type { Tx } from "../transactions.repository.js";
import { recognizedTotal } from "./service-pricing.js";
import { type ServiceRow, ServicesRepository } from "./services.repository.js";

type ServiceInput = CreateServiceTransactionInput | UpdateServiceTransactionInput;

@Injectable()
export class ServicesService {
  constructor(
    @Inject(ServicesRepository) private readonly services: ServicesRepository,
    @Inject(ReferenceResolver) private readonly references: ReferenceResolver,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
  ) {}

  async create(tx: Tx, userId: string, input: CreateServiceTransactionInput): Promise<TransactionDto> {
    const row = await this.resolve(tx, userId, input);
    const created = await this.services.create(tx, userId, row);

    return toTransactionDto(created);
  }

  async update(tx: Tx, userId: string, id: string, input: UpdateServiceTransactionInput): Promise<TransactionDto> {
    const row = await this.resolve(tx, userId, input);
    const updated = await this.services.update(tx, userId, id, row);

    return toTransactionDto(updated);
  }

  private async resolve(tx: Tx, userId: string, input: ServiceInput): Promise<ServiceRow> {
    const scope = await this.references.game(tx, userId, input.gameId);
    const { gameId } = scope;
    const serviceId = await this.service(tx, scope, input);
    const accountId = await this.references.account(tx, userId, gameId, input.accountId);
    const serverId = await this.references.server(tx, scope, input);
    const customerId = await this.references.customer(tx, userId, input);
    const total = recognizedTotal(input);
    const startedAt = fromIsoDateTime(input.startedAt);

    return {
      gameId,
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
      total: total?.toFixed(2) ?? null,
    };
  }

  private async service(tx: Tx, scope: FirstUseScope, input: ServiceInput): Promise<string> {
    const { userId, gameId } = scope;
    const newService = "newService" in input ? input.newService : undefined;

    if (newService && "referenceId" in newService) {
      const { serviceTypeId } = newService;
      const entry = await this.reference.resolveService(tx, scope.referenceGameId, newService, "serviceId");
      const chosenCategoryId = serviceTypeId && (await this.serviceType(tx, scope, serviceTypeId));

      return ensureService(tx, scope, { ...entry, chosenCategoryId });
    }

    if (newService) {
      const serviceTypeId = await this.serviceType(tx, scope, newService.serviceTypeId);
      const created = await uniqueName(
        () => this.services.createService(tx, userId, gameId, serviceTypeId, newService.name),
        undefined,
        { field: "serviceId" },
      );

      return created.id;
    }

    if (!input.serviceId) {
      throw fieldError("serviceId", "Choose a service");
    }

    return inGame(
      await this.services.findService(tx, userId, input.serviceId),
      gameId,
      "serviceId",
      "The service does not belong to the game",
    );
  }

  private async serviceType(tx: Tx, { userId, gameId }: FirstUseScope, id: string): Promise<string> {
    return inGame(
      await this.services.findServiceType(tx, userId, id),
      gameId,
      "serviceTypeId",
      "The service category does not belong to the game",
    );
  }
}
