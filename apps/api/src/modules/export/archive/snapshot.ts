import type { Prisma } from "@naji/database";

const PAGE_SIZE = 1000;

const byGameAndName = [{ game: { name: "asc" } }, { name: "asc" }] as const;
const nameOnly = { select: { name: true } } as const;

const RECORD_SELECT = {
  id: true,
  type: true,
  quantity: true,
  total: true,
  costOfSale: true,
  profit: true,
  occurredOn: true,
  description: true,
  game: nameOnly,
  account: nameOnly,
  server: nameOnly,
  customer: nameOnly,
  asset: { select: { name: true, category: nameOnly } },
  serviceDetail: {
    select: {
      status: true,
      pricing: true,
      price: true,
      billableMinutes: true,
      startedAt: true,
      completedAt: true,
      service: { select: { name: true, serviceCategory: nameOnly } },
    },
  },
  media: { select: { position: true, filename: true }, orderBy: { position: "asc" } },
} satisfies Prisma.TransactionSelect;

export type ExportedRecord = Prisma.TransactionGetPayload<{ select: typeof RECORD_SELECT }> & { number: number };

export type ExportedAttachment = {
  recordNumber: number;
  position: number;
  filename: string;
  mediaType: string;
  storageKey: string;
};

export type Snapshot = Awaited<ReturnType<typeof openSnapshot>>;

export async function openSnapshot(tx: Prisma.TransactionClient, userId: string) {
  const records = await tx.transaction.findMany({
    where: { userId },
    select: { id: true, recordKind: true },
    orderBy: [{ occurredOn: "asc" }, { sequence: "asc" }],
  });
  const numbers = new Map(records.map(({ id }, index) => [id, index + 1]));

  async function* recordsOf(kind: "ASSET" | "SERVICE"): AsyncGenerator<ExportedRecord> {
    const ids = records.filter(({ recordKind }) => recordKind === kind).map(({ id }) => id);

    for (let start = 0; start < ids.length; start += PAGE_SIZE) {
      const page = await tx.transaction.findMany({
        where: { userId, id: { in: ids.slice(start, start + PAGE_SIZE) } },
        select: RECORD_SELECT,
        orderBy: [{ occurredOn: "asc" }, { sequence: "asc" }],
      });

      for (const record of page) {
        yield { ...record, number: numberOf(record.id) };
      }
    }
  }

  function numberOf(transactionId: string): number {
    const number = numbers.get(transactionId);

    if (number === undefined) {
      throw new Error(`Transaction ${transactionId} is outside the snapshot`);
    }

    return number;
  }

  return {
    trades: () => recordsOf("ASSET"),
    services: () => recordsOf("SERVICE"),

    inventory: () =>
      tx.stock.findMany({
        where: { userId, quantity: { gt: 0n } },
        select: {
          quantity: true,
          cost: true,
          game: nameOnly,
          account: nameOnly,
          server: nameOnly,
          asset: { select: { name: true, category: nameOnly } },
        },
        orderBy: [
          { game: { name: "asc" } },
          { asset: { name: "asc" } },
          { account: { name: "asc" } },
          { server: { name: "asc" } },
        ],
      }),

    customers: () =>
      tx.customer.findMany({
        where: { userId },
        select: {
          name: true,
          phone: true,
          createdAt: true,
          communities: { select: { community: nameOnly }, orderBy: { community: { name: "asc" } } },
        },
        orderBy: { name: "asc" },
      }),

    communities: () =>
      tx.community.findMany({
        where: { userId },
        select: { name: true, link: true, note: true, createdAt: true, _count: { select: { members: true } } },
        orderBy: { name: "asc" },
      }),

    games: () =>
      tx.game.findMany({ where: { userId }, select: { name: true, createdAt: true }, orderBy: { name: "asc" } }),

    accounts: () =>
      tx.account.findMany({ where: { userId }, select: { name: true, game: nameOnly }, orderBy: [...byGameAndName] }),

    servers: () =>
      tx.server.findMany({ where: { userId }, select: { name: true, game: nameOnly }, orderBy: [...byGameAndName] }),

    assets: () =>
      tx.asset.findMany({
        where: { userId },
        select: { name: true, game: nameOnly, category: nameOnly },
        orderBy: [...byGameAndName],
      }),

    serviceNames: () =>
      tx.service.findMany({
        where: { userId },
        select: { name: true, game: nameOnly, serviceCategory: nameOnly },
        orderBy: [...byGameAndName],
      }),

    assetCategories: () =>
      tx.category.findMany({ where: { userId }, select: { name: true, game: nameOnly }, orderBy: [...byGameAndName] }),

    serviceCategories: () =>
      tx.serviceCategory.findMany({
        where: { userId },
        select: { name: true, game: nameOnly },
        orderBy: [...byGameAndName],
      }),

    async attachments(): Promise<ExportedAttachment[]> {
      const media = await tx.transactionMedia.findMany({
        where: { userId },
        select: { transactionId: true, position: true, filename: true, mediaType: true, storageKey: true },
      });

      return media
        .map(({ transactionId, ...attachment }) => ({ ...attachment, recordNumber: numberOf(transactionId) }))
        .sort((a, b) => a.recordNumber - b.recordNumber || a.position - b.position);
    },
  };
}
