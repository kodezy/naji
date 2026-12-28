import { randomUUID } from "node:crypto";

import type { INestApplicationContext } from "@nestjs/common";

import { AUTH, type Auth } from "../modules/auth/auth.js";
import { AccountsService } from "../modules/catalog/accounts/accounts.service.js";
import { AssetsService } from "../modules/catalog/assets/assets.service.js";
import { CategoriesService } from "../modules/catalog/assets/categories/categories.service.js";
import { GamesService } from "../modules/catalog/games/games.service.js";
import { ServersService } from "../modules/catalog/servers/servers.service.js";
import { ServiceCategoriesService } from "../modules/catalog/services/categories/service-categories.service.js";
import { ServicesService } from "../modules/catalog/services/services.service.js";
import { CommunitiesService } from "../modules/communities/communities.service.js";
import { CustomersService } from "../modules/customers/customers.service.js";
import { TransactionsService } from "../modules/transactions/transactions.service.js";
import { toIsoDateTime } from "../shared/date/iso-date.js";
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
  { name: "Rafael Souza", phone: "+5511988880001" },
  { name: "Camila Duarte", phone: "+5521977770002" },
  { name: "Lucas Prado", phone: "+5531966660003" },
  { name: "Bianca Martins" },
  { name: "Thiago Neves", phone: "+5541955550004" },
];

const COMMUNITIES = [
  { name: "Valhalla Market", icon: "whatsapp", members: ["Rafael Souza", "Camila Duarte", "Lucas Prado"] },
  { name: "Prontera Traders", icon: "discord", members: ["Lucas Prado", "Bianca Martins", "Thiago Neves"] },
] as const;

const SERVICES = [
  { name: "Level 1 to 70", category: "Level", price: "60.00", status: "COMPLETED", startedDaysAgo: 21 },
  { name: "Endless Tower run", category: "Quest", price: "25.00", status: "COMPLETED", startedDaysAgo: 9 },
  { name: "Endless Tower run", category: "Quest", price: "25.00", status: "COMPLETED", startedDaysAgo: 3 },
  { name: "Job quest", category: "Quest", price: "18.00", status: "CANCELED", startedDaysAgo: 6 },
  { name: "Level 70 to 99", category: "Level", price: "140.00", status: "IN_PROGRESS", startedDaysAgo: 2 },
  { name: "Skill quest", category: "Skill", price: "12.00", status: "IN_PROGRESS", startedDaysAgo: 1 },
] as const;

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
  const games = app.get(GamesService, { strict: false });
  const accounts = app.get(AccountsService, { strict: false });
  const assets = app.get(AssetsService, { strict: false });
  const services = app.get(ServicesService, { strict: false });
  const customers = app.get(CustomersService, { strict: false });
  const communities = app.get(CommunitiesService, { strict: false });
  const transactions = app.get(TransactionsService, { strict: false });
  const auth = app.get<Auth>(AUTH, { strict: false });
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  const userId = existing?.id ?? (await auth.api.signUpEmail({ body: { email, password, name: "Demo" } })).user.id;

  await prisma.user.update({ where: { id: userId }, data: { emailVerified: true } });

  if ((await games.list(userId)).length > 0) {
    return { skipped: true, transactions: 0 };
  }

  const game = await games.create(userId, { name: "Ragnarok Online" });
  const categories = await app.get(CategoriesService, { strict: false }).list(userId, { gameId: game.id });
  const categoryId = (name: string) => categories.find((category) => category.name === name)?.id ?? "";
  const server = await app.get(ServersService, { strict: false }).create(userId, { gameId: game.id, name: "Valhalla" });
  const main = await accounts.create(userId, { gameId: game.id, name: "Main account" });
  const trade = await accounts.create(userId, { gameId: game.id, name: "Trade account" });

  const sellables: Priced[] = [];

  for (const [category, definitions] of [
    ["Item", ITEMS],
    ["Character", CHARACTERS],
  ] as const) {
    for (const { name, price } of definitions) {
      const asset = await assets.create(userId, { gameId: game.id, categoryId: categoryId(category), name });

      sellables.push({ id: asset.id, price, isCharacter: category === "Character" });
    }
  }

  const buyers = [];

  for (const customer of CUSTOMERS) {
    buyers.push(await customers.create(userId, customer));
  }

  for (const { name, icon, members } of COMMUNITIES) {
    const customerIds = buyers.filter((buyer) => members.some((member) => member === buyer.name)).map(({ id }) => id);

    await communities.create(userId, { name, icon, customerIds });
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
        serverId: server.id,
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

  const serviceCategories = await app
    .get(ServiceCategoriesService, { strict: false })
    .list(userId, { gameId: game.id });
  const serviceCategoryId = (name: string) => serviceCategories.find((category) => category.name === name)?.id ?? "";
  const serviceIds = new Map<string, string>();

  for (const { name, category, price, status, startedDaysAgo } of SERVICES) {
    let serviceId = serviceIds.get(name);

    if (!serviceId) {
      const service = await services.create(userId, {
        gameId: game.id,
        serviceCategoryId: serviceCategoryId(category),
        name,
      });

      serviceId = service.id;
      serviceIds.set(name, serviceId);
    }

    await transactions.create(userId, randomUUID(), {
      recordKind: "SERVICE",
      gameId: game.id,
      serverId: server.id,
      accountId: main.id,
      customerId: pick(buyers).id,
      serviceId,
      status,
      pricing: "FIXED",
      price,
      startedAt: daysAgo(startedDaysAgo),
      completedAt: status === "COMPLETED" ? daysAgo(startedDaysAgo - 1) : undefined,
    });

    created++;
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
  date.setUTCHours(12, 0, 0, 0);

  return toIsoDateTime(date);
}
