import {
  type Account,
  type Asset,
  type Category,
  categoryIconSchema,
  type Game,
  type Server,
  type Service,
  type ServiceCategory,
} from "@naji/schemas";

type LinkRow = { referenceId: string | null };
type GameRow = LinkRow & { id: string; name: string };
type ScopedRow = { id: string; gameId: string; name: string };
type ServerRow = ScopedRow & LinkRow;
type CategoryRow = ScopedRow & LinkRow & { icon: string };
type AssetRow = ScopedRow & LinkRow & { categoryId: string };
type ServiceRow = ScopedRow & LinkRow & { serviceCategoryId: string };

export function toGame({ id, name, referenceId }: GameRow): Game {
  return { id, name, referenceId };
}

export function toAccount({ id, gameId, name }: ScopedRow): Account {
  return { id, gameId, name };
}

export function toServer({ id, gameId, name, referenceId }: ServerRow): Server {
  return { id, gameId, name, referenceId };
}

export function toCategory({ id, gameId, name, icon, referenceId }: CategoryRow): Category {
  return { id, gameId, name, icon: categoryIconSchema.parse(icon), referenceId };
}

export function toAsset({ id, gameId, categoryId, name, referenceId }: AssetRow): Asset {
  return { id, gameId, categoryId, name, referenceId };
}

export function toServiceCategory({ id, gameId, name, icon, referenceId }: CategoryRow): ServiceCategory {
  return { id, gameId, name, icon: categoryIconSchema.parse(icon), referenceId };
}

export function toService({ id, gameId, serviceCategoryId, name, referenceId }: ServiceRow): Service {
  return { id, gameId, serviceCategoryId, name, referenceId };
}
