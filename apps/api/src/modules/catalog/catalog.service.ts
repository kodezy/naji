import type { Prisma } from "@naji/database";
import type {
  AssetsQuery,
  CreateAccountInput,
  CreateAssetInput,
  CreateCategoryInput,
  CreateGameInput,
  CreateServerInput,
  CreateServiceCategoryInput,
  CreateServiceInput,
  DeleteGameWithRecordsInput,
  GameDeletionImpact,
  GameScopedQuery,
  UpdateAccountInput,
  UpdateAssetInput,
  UpdateCategoryInput,
  UpdateGameInput,
  UpdateServerInput,
  UpdateServiceCategoryInput,
  UpdateServiceInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { conflict, inUse, invalidReference, notFound } from "../../shared/http/app-error.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../reference/reference.service.js";
import { TransactionMediaService } from "../transactions/media/transaction-media.service.js";
import { TransactionsService } from "../transactions/transactions.service.js";
import { toAccount, toAsset, toCategory, toGame, toServer, toService, toServiceCategory } from "./catalog.mapper.js";
import { CatalogRepository } from "./catalog.repository.js";
import { ensureAsset, ensureServer, ensureService, type FirstUseScope } from "./first-use.js";

const DEFAULT_CATEGORIES = [
  { name: "Item", icon: "package" },
  { name: "Character", icon: "user-round" },
  { name: "Currency", icon: "coins" },
] as const;

const DEFAULT_SERVICE_CATEGORIES = [
  { name: "Level", icon: "trending-up" },
  { name: "Quest", icon: "scroll-text" },
  { name: "Skill", icon: "wand-sparkles" },
  { name: "Intermediary", icon: "handshake" },
] as const;

const DEFAULT_CONTENTS = { categories: DEFAULT_CATEGORIES, serviceCategories: DEFAULT_SERVICE_CATEGORIES };

@Injectable()
export class CatalogService {
  constructor(
    @Inject(CatalogRepository) private readonly catalog: CatalogRepository,
    @Inject(TransactionsService) private readonly transactions: TransactionsService,
    @Inject(TransactionMediaService) private readonly media: TransactionMediaService,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
  ) {}

  async listGames(userId: string) {
    const games = await this.catalog.listGames(userId);

    return games.map(toGame);
  }

  async getGame(userId: string, id: string) {
    return toGame(await this.findGame(userId, id));
  }

  async createGame(userId: string, { name, reference }: CreateGameInput) {
    const contents = reference
      ? { referenceId: reference.gameId, ...(await this.reference.gameTemplate(reference)) }
      : DEFAULT_CONTENTS;

    return toGame(await uniqueName(() => this.catalog.createGame(userId, { name, ...contents })));
  }

  async updateGame(userId: string, id: string, input: UpdateGameInput) {
    await this.findGame(userId, id);

    return toGame(await uniqueName(() => this.catalog.updateGame(userId, id, input.name)));
  }

  async deleteGame(userId: string, id: string) {
    await this.findGame(userId, id);

    if (Object.values(await this.catalog.gameContents(userId, id)).some((count) => count > 0)) {
      throw inUse("The game still has accounts, servers, assets, services, or transactions");
    }

    await this.catalog.deleteGame(userId, id);
  }

  async gameDeletionImpact(userId: string, id: string): Promise<GameDeletionImpact> {
    await this.findGame(userId, id);

    return this.catalog.gameContents(userId, id);
  }

  async deleteGameWithRecords(userId: string, id: string, { name, ...impact }: DeleteGameWithRecordsInput) {
    const keys = await this.catalog.transact(async (tx) => {
      await this.transactions.lockStocksOfGame(tx, userId, id);

      const game = await this.catalog.lockGame(tx, userId, id);

      if (!game) {
        throw notFound();
      }

      if (game.name !== name) {
        throw conflict("The game name changed. Open the dialog again to confirm the current name");
      }

      const current = await this.catalog.gameContents(userId, id, tx);

      if (Object.entries(current).some(([kind, count]) => impact[kind as keyof GameDeletionImpact] !== count)) {
        throw conflict("The game records changed. Review the deletion again");
      }

      const keys = await this.transactions.removeForGame(tx, userId, id, current.transactions);

      await this.catalog.deleteGameWithContents(tx, userId, id);

      return keys;
    });

    await this.media.discard(keys);
  }

  async listAccounts(userId: string, { gameId }: GameScopedQuery) {
    const accounts = await this.catalog.listAccounts(userId, gameId);

    return accounts.map(toAccount);
  }

  async getAccount(userId: string, id: string) {
    return toAccount(await this.findAccount(userId, id));
  }

  async createAccount(userId: string, input: CreateAccountInput) {
    await this.requireGame(userId, input.gameId);

    return toAccount(await uniqueName(() => this.catalog.createAccount(userId, input)));
  }

  async updateAccount(userId: string, id: string, input: UpdateAccountInput) {
    await this.findAccount(userId, id);

    return toAccount(await uniqueName(() => this.catalog.updateAccount(userId, id, input.name)));
  }

  async deleteAccount(userId: string, id: string) {
    await this.findAccount(userId, id);

    if (await this.catalog.hasTransactions(userId, { accountId: id })) {
      throw inUse("The account has transactions");
    }

    await this.catalog.deleteAccount(userId, id);
  }

  async listServers(userId: string, { gameId }: GameScopedQuery) {
    const servers = await this.catalog.listServers(userId, gameId);

    return servers.map(toServer);
  }

  async getServer(userId: string, id: string) {
    return toServer(await this.findServer(userId, id));
  }

  async createServer(userId: string, input: CreateServerInput) {
    if ("referenceId" in input) {
      const id = await this.catalog.transact(async (tx) => {
        const scope = await this.firstUseScope(tx, userId, input.gameId);
        const entry = await this.reference.resolveServer(tx, scope.referenceGameId, input, "referenceId");

        return ensureServer(tx, scope, entry);
      });

      return this.getServer(userId, id);
    }

    await this.requireGame(userId, input.gameId);

    return toServer(await uniqueName(() => this.catalog.createServer(userId, input)));
  }

  async updateServer(userId: string, id: string, input: UpdateServerInput) {
    await this.findServer(userId, id);

    return toServer(await uniqueName(() => this.catalog.updateServer(userId, id, input.name)));
  }

  async deleteServer(userId: string, id: string) {
    await this.findServer(userId, id);

    if (await this.catalog.hasTransactions(userId, { serverId: id })) {
      throw inUse("The server has transactions");
    }

    await this.catalog.deleteServer(userId, id);
  }

  async listCategories(userId: string, { gameId }: GameScopedQuery) {
    const categories = await this.catalog.listCategories(userId, gameId);

    return categories.map(toCategory);
  }

  async getCategory(userId: string, id: string) {
    return toCategory(await this.findCategory(userId, id));
  }

  async createCategory(userId: string, input: CreateCategoryInput) {
    await this.requireGame(userId, input.gameId);

    return toCategory(await uniqueName(() => this.catalog.createCategory(userId, input)));
  }

  async updateCategory(userId: string, id: string, input: UpdateCategoryInput) {
    await this.findCategory(userId, id);

    return toCategory(await uniqueName(() => this.catalog.updateCategory(userId, id, input)));
  }

  async deleteCategory(userId: string, id: string) {
    await this.findCategory(userId, id);

    if ((await this.catalog.countCategoryAssets(userId, id)) > 0) {
      throw inUse("The category still has assets");
    }

    await this.catalog.deleteCategory(userId, id);
  }

  async listServiceCategories(userId: string, { gameId }: GameScopedQuery) {
    const serviceCategories = await this.catalog.listServiceCategories(userId, gameId);

    return serviceCategories.map(toServiceCategory);
  }

  async getServiceCategory(userId: string, id: string) {
    return toServiceCategory(await this.findServiceCategory(userId, id));
  }

  async createServiceCategory(userId: string, input: CreateServiceCategoryInput) {
    await this.requireGame(userId, input.gameId);

    return toServiceCategory(await uniqueName(() => this.catalog.createServiceCategory(userId, input)));
  }

  async updateServiceCategory(userId: string, id: string, input: UpdateServiceCategoryInput) {
    await this.findServiceCategory(userId, id);

    return toServiceCategory(await uniqueName(() => this.catalog.updateServiceCategory(userId, id, input)));
  }

  async deleteServiceCategory(userId: string, id: string) {
    await this.findServiceCategory(userId, id);

    if ((await this.catalog.countServiceCategoryServices(userId, id)) > 0) {
      throw inUse("The service category still has services");
    }

    await this.catalog.deleteServiceCategory(userId, id);
  }

  async listServices(userId: string, { gameId }: GameScopedQuery) {
    const services = await this.catalog.listServices(userId, gameId);

    return services.map(toService);
  }

  async getService(userId: string, id: string) {
    return toService(await this.findService(userId, id));
  }

  async createService(userId: string, input: CreateServiceInput) {
    if ("referenceId" in input) {
      const { gameId, serviceCategoryId } = input;

      if (serviceCategoryId) {
        await this.requireServiceCategory(userId, serviceCategoryId, gameId);
      }

      const id = await this.catalog.transact(async (tx) => {
        const scope = await this.firstUseScope(tx, userId, gameId);
        const entry = await this.reference.resolveService(tx, scope.referenceGameId, input, "referenceId");

        return ensureService(tx, scope, { ...entry, chosenCategoryId: serviceCategoryId });
      });

      return this.getService(userId, id);
    }

    await this.requireGame(userId, input.gameId);
    await this.requireServiceCategory(userId, input.serviceCategoryId, input.gameId);

    return toService(await uniqueName(() => this.catalog.createService(userId, input)));
  }

  async updateService(userId: string, id: string, input: UpdateServiceInput) {
    const service = await this.findService(userId, id);

    if (input.serviceCategoryId) {
      await this.requireServiceCategory(userId, input.serviceCategoryId, service.gameId);
    }

    return toService(await uniqueName(() => this.catalog.updateService(userId, id, input)));
  }

  async deleteService(userId: string, id: string) {
    await this.findService(userId, id);

    if (await this.catalog.serviceHasTransactions(userId, id)) {
      throw inUse("The service has transactions");
    }

    await this.catalog.deleteService(userId, id);
  }

  async listAssets(userId: string, { gameId, q }: AssetsQuery) {
    const assets = await this.catalog.listAssets(userId, gameId, q);

    return assets.map(toAsset);
  }

  async getAsset(userId: string, id: string) {
    return toAsset(await this.findAsset(userId, id));
  }

  async createAsset(userId: string, input: CreateAssetInput) {
    if ("referenceId" in input) {
      const { gameId, categoryId } = input;

      if (categoryId) {
        await this.requireCategory(userId, categoryId, gameId);
      }

      const id = await this.catalog.transact(async (tx) => {
        const scope = await this.firstUseScope(tx, userId, gameId);
        const entry = await this.reference.resolveAsset(tx, scope.referenceGameId, input, "referenceId");

        return ensureAsset(tx, scope, { ...entry, chosenCategoryId: categoryId });
      });

      return this.getAsset(userId, id);
    }

    await this.requireGame(userId, input.gameId);
    await this.requireCategory(userId, input.categoryId, input.gameId);

    return toAsset(await uniqueName(() => this.catalog.createAsset(userId, input)));
  }

  async updateAsset(userId: string, id: string, input: UpdateAssetInput) {
    const asset = await this.findAsset(userId, id);

    if (input.categoryId) {
      await this.requireCategory(userId, input.categoryId, asset.gameId);
    }

    return toAsset(await uniqueName(() => this.catalog.updateAsset(userId, id, input)));
  }

  async deleteAsset(userId: string, id: string) {
    await this.findAsset(userId, id);

    if (await this.catalog.hasTransactions(userId, { assetId: id })) {
      throw inUse("The asset has transactions");
    }

    await this.catalog.deleteAsset(userId, id);
  }

  private async findGame(userId: string, id: string) {
    return orNotFound(await this.catalog.findGame(userId, id));
  }

  private async findAccount(userId: string, id: string) {
    return orNotFound(await this.catalog.findAccount(userId, id));
  }

  private async findServer(userId: string, id: string) {
    return orNotFound(await this.catalog.findServer(userId, id));
  }

  private async findCategory(userId: string, id: string) {
    return orNotFound(await this.catalog.findCategory(userId, id));
  }

  private async findServiceCategory(userId: string, id: string) {
    return orNotFound(await this.catalog.findServiceCategory(userId, id));
  }

  private async findService(userId: string, id: string) {
    return orNotFound(await this.catalog.findService(userId, id));
  }

  private async findAsset(userId: string, id: string) {
    return orNotFound(await this.catalog.findAsset(userId, id));
  }

  private async firstUseScope(tx: Prisma.TransactionClient, userId: string, gameId: string): Promise<FirstUseScope> {
    const game = orNotFound(await this.catalog.findGame(userId, gameId, tx));

    return { userId, gameId, referenceGameId: game.referenceId };
  }

  private async requireGame(userId: string, id: string) {
    if (!(await this.catalog.gameExists(userId, id))) {
      throw notFound();
    }
  }

  private async requireServiceCategory(userId: string, id: string, gameId: string) {
    if (!(await this.catalog.serviceCategoryInGame(userId, id, gameId))) {
      throw invalidReference("The service category does not belong to this game");
    }
  }

  private async requireCategory(userId: string, id: string, gameId: string) {
    if (!(await this.catalog.categoryInGame(userId, id, gameId))) {
      throw invalidReference("The category does not belong to this game");
    }
  }
}

function orNotFound<T>(row: T | null | undefined): T {
  if (!row) {
    throw notFound();
  }

  return row;
}
