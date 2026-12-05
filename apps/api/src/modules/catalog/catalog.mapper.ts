import type { Account, Asset, Category, Game, World } from "@naji/schemas";

type GameRow = { id: string; name: string; currencyAssetId: string | null };
type ScopedRow = { id: string; gameId: string; name: string };
type CategoryRow = { id: string; name: string };
type AssetRow = ScopedRow & { categoryId: string; game: { currencyAssetId: string | null } };

export function toGame({ id, name, currencyAssetId }: GameRow): Game {
  return { id, name, currencyAssetId };
}

export function toAccount({ id, gameId, name }: ScopedRow): Account {
  return { id, gameId, name };
}

export function toWorld({ id, gameId, name }: ScopedRow): World {
  return { id, gameId, name };
}

export function toCategory({ id, name }: CategoryRow): Category {
  return { id, name };
}

export function toAsset({ id, gameId, categoryId, name, game }: AssetRow): Asset {
  return { id, gameId, categoryId, name, isCurrency: game.currencyAssetId === id };
}
