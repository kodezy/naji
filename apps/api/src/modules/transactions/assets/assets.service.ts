import type { CreateAssetTransactionInput, TransactionDto, UpdateAssetTransactionInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { fromIsoDateTime } from "../../../shared/date/iso-date.js";
import { conflict, invalidReference } from "../../../shared/http/app-error.js";
import { ensureAsset, type FirstUseScope } from "../../../shared/prisma/first-use.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../../reference/reference.service.js";
import { ReferenceResolver } from "../references.js";
import { toTransactionDto } from "../transaction.mapper.js";
import type { Tx } from "../transactions.repository.js";
import { type AssetRow, AssetsRepository, type StockIdentity } from "./assets.repository.js";
import { isBefore, lockStocks, type Position, rebuildFrom } from "./ledger/writer.js";

type References = StockIdentity & { customerId: string | null };

type AssetInput = Pick<
  CreateAssetTransactionInput,
  "gameId" | "accountId" | "serverId" | "type" | "quantity" | "total" | "occurredOn" | "description"
> & {
  assetId?: string;
  newAsset?: CreateAssetTransactionInput["newAsset"];
  newServer?: CreateAssetTransactionInput["newServer"];
  customerId?: string;
  newCustomer?: CreateAssetTransactionInput["newCustomer"];
};

type StoredTrade = { id: string; stockId: string } & Position;

@Injectable()
export class AssetsService {
  constructor(
    @Inject(AssetsRepository) private readonly assets: AssetsRepository,
    @Inject(ReferenceResolver) private readonly references: ReferenceResolver,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
  ) {}

  async create(tx: Tx, userId: string, input: CreateAssetTransactionInput): Promise<TransactionDto> {
    const references = await this.resolveReferences(tx, userId, input);
    const stockId = await this.assets.ensureStock(tx, userId, references);

    await lockStocks(tx, userId, [stockId]);

    const row = await this.assets.create(tx, userId, stockId, this.rowData(input, references));

    await rebuildFrom(tx, userId, stockId, { occurredOn: row.occurredOn, sequence: row.sequence });

    return toTransactionDto(await this.assets.load(tx, userId, row.id));
  }

  async update(
    tx: Tx,
    userId: string,
    existing: StoredTrade,
    input: UpdateAssetTransactionInput,
  ): Promise<TransactionDto> {
    const { id } = existing;
    const references = await this.resolveReferences(tx, userId, input);
    const targetStockId = await this.assets.ensureStock(tx, userId, references);

    await lockStocks(tx, userId, [existing.stockId, targetStockId]);
    await this.requireUnchanged(tx, userId, [existing], "edited");

    const row = await this.assets.update(tx, userId, id, targetStockId, this.rowData(input, references));
    const oldPosition = { occurredOn: existing.occurredOn, sequence: existing.sequence };
    const newPosition = { occurredOn: row.occurredOn, sequence: row.sequence };

    if (existing.stockId === targetStockId) {
      await rebuildFrom(tx, userId, targetStockId, isBefore(newPosition, oldPosition) ? newPosition : oldPosition);
    } else {
      await rebuildFrom(tx, userId, existing.stockId, oldPosition);
      await rebuildFrom(tx, userId, targetStockId, newPosition);
    }

    return toTransactionDto(await this.assets.load(tx, userId, id));
  }

  async lock(tx: Tx, userId: string, trades: StoredTrade[]): Promise<void> {
    if (trades.length === 0) {
      return;
    }

    await lockStocks(
      tx,
      userId,
      trades.map(({ stockId }) => stockId),
    );
    await this.requireUnchanged(tx, userId, trades, "deleted");
  }

  async rebuild(tx: Tx, userId: string, trades: StoredTrade[]): Promise<void> {
    for (const [stockId, from] of earliestByStock(trades)) {
      await rebuildFrom(tx, userId, stockId, from);
    }
  }

  private rowData(input: AssetInput, references: References): AssetRow {
    return {
      ...references,
      type: input.type,
      quantity: BigInt(input.quantity),
      total: input.total,
      occurredOn: fromIsoDateTime(input.occurredOn),
      description: input.description || null,
    };
  }

  private async resolveReferences(tx: Tx, userId: string, input: AssetInput): Promise<References> {
    const scope = await this.references.game(tx, userId, input.gameId);
    const { gameId } = scope;
    const accountId = await this.references.account(tx, userId, gameId, input.accountId);
    const assetId = await this.resolveAsset(tx, scope, input);
    const serverId = await this.references.server(tx, scope, input);
    const customerId = await this.references.customer(tx, userId, input);

    return { gameId, accountId, assetId, serverId, customerId };
  }

  private async resolveAsset(tx: Tx, scope: FirstUseScope, input: AssetInput) {
    const { userId, gameId } = scope;
    const { newAsset } = input;

    if (newAsset && "referenceId" in newAsset) {
      const { categoryId } = newAsset;
      const entry = await this.reference.resolveAsset(tx, scope.referenceGameId, newAsset, "assetId");
      const chosenCategoryId = categoryId && (await this.requireCategory(tx, scope, categoryId));

      return ensureAsset(tx, scope, { ...entry, chosenCategoryId });
    }

    if (newAsset) {
      const categoryId = await this.requireCategory(tx, scope, newAsset.categoryId);
      const asset = await uniqueName(
        () => this.assets.createAsset(tx, userId, gameId, categoryId, newAsset.name),
        undefined,
        { field: "assetId" },
      );

      return asset.id;
    }

    const asset = input.assetId ? await this.assets.findAsset(tx, userId, gameId, input.assetId) : null;

    if (!asset) {
      throw invalidReference("The asset does not belong to the game");
    }

    return asset.id;
  }

  private async requireCategory(tx: Tx, { userId, gameId }: FirstUseScope, id: string): Promise<string> {
    const category = await this.assets.findCategory(tx, userId, gameId, id);

    if (!category) {
      throw invalidReference("The category does not belong to this game");
    }

    return category.id;
  }

  private async requireUnchanged(tx: Tx, userId: string, trades: StoredTrade[], action: "edited" | "deleted") {
    const stockOf = await this.assets.currentStockIds(
      tx,
      userId,
      trades.map(({ id }) => id),
    );

    if (trades.some(({ id, stockId }) => stockOf.get(id) !== stockId)) {
      throw conflict(`A transaction changed while it was being ${action}; try again`);
    }
  }
}

function earliestByStock(rows: { stockId: string; occurredOn: Date; sequence: bigint }[]): Map<string, Position> {
  const earliest = new Map<string, Position>();

  for (const { stockId, occurredOn, sequence } of rows) {
    const known = earliest.get(stockId);

    if (!known || isBefore({ occurredOn, sequence }, known)) {
      earliest.set(stockId, { occurredOn, sequence });
    }
  }

  return earliest;
}
