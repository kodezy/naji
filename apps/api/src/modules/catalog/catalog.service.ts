import type {
  AssetsQuery,
  CreateAccountInput,
  CreateAssetInput,
  CreateCategoryInput,
  CreateGameInput,
  CreateWorldInput,
  GameScopedQuery,
  SetCurrencyInput,
  UpdateAccountInput,
  UpdateAssetInput,
  UpdateCategoryInput,
  UpdateGameInput,
  UpdateWorldInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse, invalidReference, notFound } from "../../shared/http/app-error.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { toAccount, toAsset, toCategory, toGame, toWorld } from "./catalog.mapper.js";

const WITH_GAME = { game: { select: { currencyAssetId: true } } } as const;

@Injectable()
export class CatalogService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listGames(userId: string) {
    const games = await this.prisma.game.findMany({ where: { userId }, orderBy: { name: "asc" } });

    return games.map(toGame);
  }

  async getGame(userId: string, id: string) {
    return toGame(await this.findGame(userId, id));
  }

  async createGame(userId: string, input: CreateGameInput) {
    return toGame(await uniqueName(() => this.prisma.game.create({ data: { userId, name: input.name } })));
  }

  async updateGame(userId: string, id: string, input: UpdateGameInput) {
    await this.findGame(userId, id);

    return toGame(await uniqueName(() => this.prisma.game.update({ where: { id }, data: { name: input.name } })));
  }

  async setCurrency(userId: string, id: string, input: SetCurrencyInput) {
    const game = await this.findGame(userId, id);
    const asset = await this.prisma.asset.findFirst({ where: { id: input.assetId, userId, gameId: id } });

    if (!asset) {
      throw invalidReference("The asset does not belong to this game");
    }

    if (
      asset.id !== game.currencyAssetId &&
      (await this.hasLedger(userId, { assetId: { in: [asset.id, game.currencyAssetId ?? asset.id] } }))
    ) {
      throw inUse("The current or the new currency already has transactions");
    }

    return toGame(await this.prisma.game.update({ where: { id }, data: { currencyAssetId: asset.id } }));
  }

  async deleteGame(userId: string, id: string) {
    await this.findGame(userId, id);

    const [accounts, worlds, assets] = await Promise.all([
      this.prisma.account.count({ where: { userId, gameId: id } }),
      this.prisma.world.count({ where: { userId, gameId: id } }),
      this.prisma.asset.count({ where: { userId, gameId: id } }),
    ]);

    if (accounts + worlds + assets > 0) {
      throw inUse("The game still has accounts, worlds, or assets");
    }

    await this.prisma.game.delete({ where: { id } });
  }

  async listAccounts(userId: string, { gameId }: GameScopedQuery) {
    const accounts = await this.prisma.account.findMany({
      where: { userId, gameId },
      orderBy: { name: "asc" },
    });

    return accounts.map(toAccount);
  }

  async getAccount(userId: string, id: string) {
    return toAccount(await this.findAccount(userId, id));
  }

  async createAccount(userId: string, input: CreateAccountInput) {
    await this.requireGame(userId, input.gameId);

    return toAccount(
      await uniqueName(() => this.prisma.account.create({ data: { userId, gameId: input.gameId, name: input.name } })),
    );
  }

  async updateAccount(userId: string, id: string, input: UpdateAccountInput) {
    await this.findAccount(userId, id);

    return toAccount(await uniqueName(() => this.prisma.account.update({ where: { id }, data: { name: input.name } })));
  }

  async deleteAccount(userId: string, id: string) {
    await this.findAccount(userId, id);

    if (await this.hasLedger(userId, { accountId: id })) {
      throw inUse("The account has transactions");
    }

    await this.prisma.account.delete({ where: { id } });
  }

  async listWorlds(userId: string, { gameId }: GameScopedQuery) {
    const worlds = await this.prisma.world.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });

    return worlds.map(toWorld);
  }

  async getWorld(userId: string, id: string) {
    return toWorld(await this.findWorld(userId, id));
  }

  async createWorld(userId: string, input: CreateWorldInput) {
    await this.requireGame(userId, input.gameId);

    return toWorld(
      await uniqueName(() => this.prisma.world.create({ data: { userId, gameId: input.gameId, name: input.name } })),
    );
  }

  async updateWorld(userId: string, id: string, input: UpdateWorldInput) {
    await this.findWorld(userId, id);

    return toWorld(await uniqueName(() => this.prisma.world.update({ where: { id }, data: { name: input.name } })));
  }

  async deleteWorld(userId: string, id: string) {
    await this.findWorld(userId, id);

    if (await this.hasLedger(userId, { worldId: id })) {
      throw inUse("The world has transactions");
    }

    await this.prisma.world.delete({ where: { id } });
  }

  async listCategories(userId: string) {
    const categories = await this.prisma.category.findMany({ where: { userId }, orderBy: { name: "asc" } });

    return categories.map(toCategory);
  }

  async getCategory(userId: string, id: string) {
    return toCategory(await this.findCategory(userId, id));
  }

  async createCategory(userId: string, input: CreateCategoryInput) {
    return toCategory(await uniqueName(() => this.prisma.category.create({ data: { userId, name: input.name } })));
  }

  async updateCategory(userId: string, id: string, input: UpdateCategoryInput) {
    await this.findCategory(userId, id);

    return toCategory(
      await uniqueName(() => this.prisma.category.update({ where: { id }, data: { name: input.name } })),
    );
  }

  async deleteCategory(userId: string, id: string) {
    await this.findCategory(userId, id);

    if ((await this.prisma.asset.count({ where: { userId, categoryId: id } })) > 0) {
      throw inUse("The category still has assets");
    }

    await this.prisma.category.delete({ where: { id } });
  }

  async listAssets(userId: string, { gameId, q }: AssetsQuery) {
    const assets = await this.prisma.asset.findMany({
      where: { userId, gameId, name: q ? { contains: q, mode: "insensitive" } : undefined },
      include: WITH_GAME,
      orderBy: { name: "asc" },
    });

    return assets.map(toAsset);
  }

  async getAsset(userId: string, id: string) {
    return toAsset(await this.findAsset(userId, id));
  }

  async createAsset(userId: string, input: CreateAssetInput) {
    await this.requireGame(userId, input.gameId);
    await this.requireCategory(userId, input.categoryId);

    return toAsset(
      await uniqueName(() =>
        this.prisma.asset.create({
          data: { userId, gameId: input.gameId, categoryId: input.categoryId, name: input.name },
          include: WITH_GAME,
        }),
      ),
    );
  }

  async updateAsset(userId: string, id: string, input: UpdateAssetInput) {
    await this.findAsset(userId, id);

    if (input.categoryId) {
      await this.requireCategory(userId, input.categoryId);
    }

    return toAsset(
      await uniqueName(() =>
        this.prisma.asset.update({
          where: { id },
          data: { name: input.name, categoryId: input.categoryId },
          include: WITH_GAME,
        }),
      ),
    );
  }

  async deleteAsset(userId: string, id: string) {
    const asset = await this.findAsset(userId, id);

    if (asset.game.currencyAssetId === id) {
      throw inUse("The asset is the currency of its game");
    }

    if (await this.hasLedger(userId, { assetId: id })) {
      throw inUse("The asset has transactions");
    }

    await this.prisma.asset.delete({ where: { id } });
  }

  private async hasLedger(
    userId: string,
    where: { accountId?: string; worldId?: string; assetId?: string | { in: string[] } },
  ) {
    const scoped = { userId, ...where };
    const [transactions, stocks] = await Promise.all([
      this.prisma.transaction.count({ where: scoped }),
      this.prisma.stock.count({ where: scoped }),
    ]);

    return transactions + stocks > 0;
  }

  private async findGame(userId: string, id: string) {
    return orNotFound(await this.prisma.game.findFirst({ where: { id, userId } }));
  }

  private async findAccount(userId: string, id: string) {
    return orNotFound(await this.prisma.account.findFirst({ where: { id, userId } }));
  }

  private async findWorld(userId: string, id: string) {
    return orNotFound(await this.prisma.world.findFirst({ where: { id, userId } }));
  }

  private async findCategory(userId: string, id: string) {
    return orNotFound(await this.prisma.category.findFirst({ where: { id, userId } }));
  }

  private async findAsset(userId: string, id: string) {
    return orNotFound(await this.prisma.asset.findFirst({ where: { id, userId }, include: WITH_GAME }));
  }

  private async requireGame(userId: string, id: string) {
    if (!(await this.prisma.game.findFirst({ where: { id, userId }, select: { id: true } }))) {
      throw invalidReference("The game does not exist");
    }
  }

  private async requireCategory(userId: string, id: string) {
    if (!(await this.prisma.category.findFirst({ where: { id, userId }, select: { id: true } }))) {
      throw invalidReference("The category does not exist");
    }
  }
}

function orNotFound<T>(row: T | null): T {
  if (!row) {
    throw notFound();
  }

  return row;
}
