import { randomUUID } from "node:crypto";

import type { INestApplicationContext } from "@nestjs/common";

import { AUTH, type Auth } from "../modules/auth/auth.js";
import { CatalogService } from "../modules/catalog/catalog.service.js";
import { CustomersService } from "../modules/customers/customers.service.js";
import { TransactionsService } from "../modules/transactions/transactions.service.js";
import { toIsoDate } from "../shared/date/iso-date.js";
import { PrismaService } from "../shared/prisma/prisma.service.js";

const DAYS = 60;
const SEED = 20260101;

const ITEMS = [
  { name: "Elunium", price: 4.5 },
  { name: "Oridecon", price: 6 },
  { name: "Old Blue Box", price: 12 },
  { name: "Angelic Chain", price: 35 },
  { name: "Valkyrie Armor", price: 80 },
  { name: "Costume Wings", price: 22 },
];

const CHARACTERS = [
  { name: "High Wizard Lv 99", price: 450 },
  { name: "Lord Knight Lv 99", price: 380 },
];

const CUSTOMERS = [
  { name: "Rafael Souza", phone: "11988880001" },
  { name: "Camila Duarte", phone: "21977770002" },
  { name: "Lucas Prado", phone: "31966660003" },
  { name: "Bianca Martins" },
  { name: "Thiago Neves", phone: "41955550004" },
];

type Credentials = { email: string; password: string };
type SeedOptions = { days?: number };
type SeedResult = { skipped: boolean; transactions: number };
type Priced = { id: string; price: number; isCharacter: boolean };

export async function seedDemo(
  app: INestApplicationContext,
  { email, password }: Credentials,
  { days = DAYS }: SeedOptions = {},
): Promise<SeedResult> {
  const prisma = app.get(PrismaService, { strict: false });
  const catalog = app.get(CatalogService, { strict: false });
  const customers = app.get(CustomersService, { strict: false });
  const transactions = app.get(TransactionsService, { strict: false });
  const auth = app.get<Auth>(AUTH, { strict: false });
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  const userId = existing?.id ?? (await auth.api.signUpEmail({ body: { email, password, name: "Demo" } })).user.id;

  if ((await catalog.listGames(userId)).length > 0) {
    return { skipped: true, transactions: 0 };
  }

  const categories = await catalog.listCategories(userId);
  const categoryId = (name: string) => categories.find((category) => category.name === name)?.id ?? "";

  const game = await catalog.createGame(userId, { name: "Ragnarok Online" });
  const world = await catalog.createWorld(userId, { gameId: game.id, name: "Valhalla" });
  const main = await catalog.createAccount(userId, { gameId: game.id, name: "Main account" });
  const trade = await catalog.createAccount(userId, { gameId: game.id, name: "Trade account" });
  const zeny = await catalog.createAsset(userId, { gameId: game.id, categoryId: categoryId("Currency"), name: "Zeny" });

  await catalog.setCurrency(userId, game.id, { assetId: zeny.id });

  const sellables: Priced[] = [];

  for (const [category, definitions] of [
    ["Item", ITEMS],
    ["Character", CHARACTERS],
  ] as const) {
    for (const { name, price } of definitions) {
      const asset = await catalog.createAsset(userId, { gameId: game.id, categoryId: categoryId(category), name });

      sellables.push({ id: asset.id, price, isCharacter: category === "Character" });
    }
  }

  const buyers = [];

  for (const customer of CUSTOMERS) {
    buyers.push(await customers.create(userId, customer));
  }

  const random = generator(SEED);
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)] as T;
  const stock = new Map<string, number>();
  const accountIds = [main.id, trade.id];
  let created = 0;

  for (let offset = days; offset >= 0; offset--) {
    const occurredOn = daysAgo(offset);
    const count = 1 + Math.floor(random() * 3);

    for (let index = 0; index < count; index++) {
      const asset = pick(sellables);
      const accountId = pick(accountIds);
      const key = `${accountId}:${asset.id}`;
      const owned = stock.get(key) ?? 0;
      const sells = owned > 0 && (asset.isCharacter || random() < 0.55);
      const quantity = asset.isCharacter
        ? 1
        : sells
          ? Math.max(1, Math.ceil(owned * (0.2 + random() * 0.6)))
          : 20 + Math.floor(random() * 180);
      const unit = asset.price * (sells ? 1.05 + random() * 0.3 : 0.85 + random() * 0.2);

      await transactions.create(userId, randomUUID(), {
        type: sells ? "SELL" : "BUY",
        gameId: game.id,
        worldId: world.id,
        accountId,
        assetId: asset.id,
        customerId: sells ? pick(buyers).id : undefined,
        quantity,
        total: (unit * quantity).toFixed(2),
        occurredOn,
      });

      stock.set(key, owned + (sells ? -quantity : quantity));
      created++;
    }
  }

  return { skipped: false, transactions: created };
}

function generator(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;

    let value = Math.imul(state ^ (state >>> 15), 1 | state);

    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function daysAgo(offset: number): string {
  const date = new Date();

  date.setUTCDate(date.getUTCDate() - offset);

  return toIsoDate(date);
}
