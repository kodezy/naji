import {
  type Account,
  type Asset,
  type Category,
  categoryIconSchema,
  type Game,
  type Server,
  type Service,
  type ServiceType,
} from "@naji/schemas";

type GameRow = { id: string; name: string };
type ScopedRow = { id: string; gameId: string; name: string };
type CategoryRow = { id: string; gameId: string; name: string; icon: string };
type AssetRow = ScopedRow & { categoryId: string };
type ServiceRow = ScopedRow & { serviceTypeId: string };

export function toGame({ id, name }: GameRow): Game {
  return { id, name };
}

export function toAccount({ id, gameId, name }: ScopedRow): Account {
  return { id, gameId, name };
}

export function toServer({ id, gameId, name }: ScopedRow): Server {
  return { id, gameId, name };
}

export function toCategory({ id, gameId, name, icon }: CategoryRow): Category {
  return { id, gameId, name, icon: categoryIconSchema.parse(icon) };
}

export function toAsset({ id, gameId, categoryId, name }: AssetRow): Asset {
  return { id, gameId, categoryId, name };
}

export function toServiceType({ id, gameId, name, icon }: CategoryRow): ServiceType {
  return { id, gameId, name, icon: categoryIconSchema.parse(icon) };
}

export function toService({ id, gameId, serviceTypeId, name }: ServiceRow): Service {
  return { id, gameId, serviceTypeId, name };
}
