import type {
  AssetsQuery,
  CreateAccountInput,
  CreateAssetInput,
  CreateCategoryInput,
  CreateGameInput,
  CreateServerInput,
  GameScopedQuery,
  UpdateAccountInput,
  UpdateAssetInput,
  UpdateCategoryInput,
  UpdateGameInput,
  UpdateServerInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse, invalidReference, notFound } from "../../shared/http/app-error.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { toAccount, toAsset, toCategory, toGame, toServer } from "./catalog.mapper.js";

const DEFAULT_CATEGORIES = [
  { name: "Item", icon: "package" },
  { name: "Character", icon: "user-round" },
  { name: "Currency", icon: "coins" },
] as const;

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

  async createGame(userId: string, { name }: CreateGameInput) {
    const game = await uniqueName(() =>
      this.prisma.$transaction(async (tx) => {
        const created = await tx.game.create({ data: { userId, name } });

        await tx.category.createMany({
          data: DEFAULT_CATEGORIES.map((category) => ({ userId, gameId: created.id, ...category })),
        });

        return created;
      }),
    );

    return toGame(game);
  }

  async updateGame(userId: string, id: string, input: UpdateGameInput) {
    await this.findGame(userId, id);

    return toGame(await uniqueName(() => this.prisma.game.update({ where: { id }, data: { name: input.name } })));
  }

  async deleteGame(userId: string, id: string) {
    await this.findGame(userId, id);

    const [accounts, servers, assets] = await Promise.all([
      this.prisma.account.count({ where: { userId, gameId: id } }),
      this.prisma.server.count({ where: { userId, gameId: id } }),
      this.prisma.asset.count({ where: { userId, gameId: id } }),
    ]);

    if (accounts + servers + assets > 0) {
      throw inUse("The game still has accounts, servers, or assets");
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

    if (await this.hasTransactions(userId, { accountId: id })) {
      throw inUse("The account has transactions");
    }

    await this.prisma.$transaction([
      this.prisma.stock.deleteMany({ where: { userId, accountId: id } }),
      this.prisma.account.delete({ where: { id } }),
    ]);
  }

  async listServers(userId: string, { gameId }: GameScopedQuery) {
    const servers = await this.prisma.server.findMany({ where: { userId, gameId }, orderBy: { name: "asc" } });

    return servers.map(toServer);
  }

  async getServer(userId: string, id: string) {
    return toServer(await this.findServer(userId, id));
  }

  async createServer(userId: string, input: CreateServerInput) {
    await this.requireGame(userId, input.gameId);

    return toServer(
      await uniqueName(() => this.prisma.server.create({ data: { userId, gameId: input.gameId, name: input.name } })),
    );
  }

  async updateServer(userId: string, id: string, input: UpdateServerInput) {
    await this.findServer(userId, id);

    return toServer(await uniqueName(() => this.prisma.server.update({ where: { id }, data: { name: input.name } })));
  }

  async deleteServer(userId: string, id: string) {
    await this.findServer(userId, id);

    if (await this.hasTransactions(userId, { serverId: id })) {
      throw inUse("The server has transactions");
    }

    await this.prisma.$transaction([
      this.prisma.stock.deleteMany({ where: { userId, serverId: id } }),
      this.prisma.server.delete({ where: { id } }),
    ]);
  }

  async listCategories(userId: string, { gameId }: GameScopedQuery) {
    const categories = await this.prisma.category.findMany({
      where: { userId, gameId },
      orderBy: { name: "asc" },
    });

    return categories.map(toCategory);
  }

  async getCategory(userId: string, id: string) {
    return toCategory(await this.findCategory(userId, id));
  }

  async createCategory(userId: string, input: CreateCategoryInput) {
    await this.requireGame(userId, input.gameId);

    return toCategory(
      await uniqueName(() =>
        this.prisma.category.create({
          data: { userId, gameId: input.gameId, name: input.name, icon: input.icon },
        }),
      ),
    );
  }

  async updateCategory(userId: string, id: string, input: UpdateCategoryInput) {
    await this.findCategory(userId, id);

    return toCategory(
      await uniqueName(() =>
        this.prisma.category.update({ where: { id }, data: { name: input.name, icon: input.icon } }),
      ),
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
      orderBy: { name: "asc" },
    });

    return assets.map(toAsset);
  }

  async getAsset(userId: string, id: string) {
    return toAsset(await this.findAsset(userId, id));
  }

  async createAsset(userId: string, input: CreateAssetInput) {
    await this.requireGame(userId, input.gameId);
    await this.requireCategory(userId, input.categoryId, input.gameId);

    return toAsset(
      await uniqueName(() =>
        this.prisma.asset.create({
          data: { userId, gameId: input.gameId, categoryId: input.categoryId, name: input.name },
        }),
      ),
    );
  }

  async updateAsset(userId: string, id: string, input: UpdateAssetInput) {
    const asset = await this.findAsset(userId, id);

    if (input.categoryId) {
      await this.requireCategory(userId, input.categoryId, asset.gameId);
    }

    return toAsset(
      await uniqueName(() =>
        this.prisma.asset.update({
          where: { id },
          data: { name: input.name, categoryId: input.categoryId },
        }),
      ),
    );
  }

  async deleteAsset(userId: string, id: string) {
    await this.findAsset(userId, id);

    if (await this.hasTransactions(userId, { assetId: id })) {
      throw inUse("The asset has transactions");
    }

    await this.prisma.$transaction([
      this.prisma.stock.deleteMany({ where: { userId, assetId: id } }),
      this.prisma.asset.delete({ where: { id } }),
    ]);
  }

  private async hasTransactions(userId: string, where: { accountId?: string; serverId?: string; assetId?: string }) {
    return (await this.prisma.transaction.count({ where: { userId, ...where } })) > 0;
  }

  private async findGame(userId: string, id: string) {
    return orNotFound(await this.prisma.game.findFirst({ where: { id, userId } }));
  }

  private async findAccount(userId: string, id: string) {
    return orNotFound(await this.prisma.account.findFirst({ where: { id, userId } }));
  }

  private async findServer(userId: string, id: string) {
    return orNotFound(await this.prisma.server.findFirst({ where: { id, userId } }));
  }

  private async findCategory(userId: string, id: string) {
    return orNotFound(await this.prisma.category.findFirst({ where: { id, userId } }));
  }

  private async findAsset(userId: string, id: string) {
    return orNotFound(await this.prisma.asset.findFirst({ where: { id, userId } }));
  }

  private async requireGame(userId: string, id: string) {
    if (!(await this.prisma.game.findFirst({ where: { id, userId }, select: { id: true } }))) {
      throw invalidReference("The game does not exist");
    }
  }

  private async requireCategory(userId: string, id: string, gameId: string) {
    if (!(await this.prisma.category.findFirst({ where: { id, userId, gameId }, select: { id: true } }))) {
      throw invalidReference("The category does not belong to this game");
    }
  }
}

function orNotFound<T>(row: T | null): T {
  if (!row) {
    throw notFound();
  }

  return row;
}
