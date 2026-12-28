import { Prisma } from "@naji/database";
import type { TransactionLocationQuery, TransactionSort } from "@naji/schemas";

import { escapeLike } from "../../shared/prisma/contains.js";
import { dateRange } from "../../shared/prisma/date-range.js";

const SORT_COLUMNS = {
  account: Prisma.sql`account.name`,
  asset: Prisma.sql`COALESCE(a.name, sv.name)`,
  customer: Prisma.sql`c.name`,
  game: Prisma.sql`game.name`,
  occurredOn: Prisma.sql`t."occurredOn"`,
  profit: Prisma.sql`t.profit`,
  quantity: Prisma.sql`t.quantity`,
  server: Prisma.sql`server.name`,
  total: Prisma.sql`t.total`,
  type: Prisma.sql`COALESCE(t.type::text, 'SERVICE')`,
  unitPrice: Prisma.sql`t.total::numeric(54, 40) / t.quantity`,
} satisfies Record<TransactionLocationQuery["sort"], Prisma.Sql>;

const CATALOG_SORT_JOINS: Partial<Record<TransactionSort, Prisma.Sql>> = {
  game: Prisma.sql`LEFT JOIN game ON game.id = t."gameId" AND game."userId" = t."userId"`,
  account: Prisma.sql`LEFT JOIN account ON account.id = t."accountId" AND account."userId" = t."userId"`,
  server: Prisma.sql`LEFT JOIN server ON server.id = t."serverId" AND server."userId" = t."userId"`,
};

export function transactionListScope(
  userId: string,
  query: TransactionLocationQuery,
  sort?: TransactionSort,
): Prisma.Sql {
  const dates = dateRange(query.from, query.to);
  const filters = [
    Prisma.sql`t."userId" = ${userId}`,
    ...idsWhere(Prisma.sql`t."gameId"`, query.gameId),
    ...idsWhere(Prisma.sql`t."accountId"`, query.accountId),
    ...idsWhere(Prisma.sql`t."serverId"`, query.serverId),
    ...idsWhere(Prisma.sql`t."assetId"`, query.assetId),
    ...idsWhere(Prisma.sql`a."categoryId"`, query.categoryId),
    ...idsWhere(Prisma.sql`t."customerId"`, query.customerId),
    ...communityWhere(userId, query.communityId),
    ...idsWhere(Prisma.sql`sv."serviceCategoryId"`, query.serviceCategoryId),
  ];

  if (query.recordKind) {
    filters.push(Prisma.sql`t."recordKind" = ${query.recordKind}::"RecordKind"`);
  }

  if (query.status) {
    filters.push(Prisma.sql`sd.status = ${query.status}::"ServiceStatus"`);
  }

  if (dates?.gte) {
    filters.push(Prisma.sql`t."occurredOn" >= ${dates.gte}`);
  }

  if (dates?.lte) {
    filters.push(Prisma.sql`t."occurredOn" <= ${dates.lte}`);
  }

  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;

    filters.push(
      Prisma.sql`(a.name ILIKE ${pattern} OR sv.name ILIKE ${pattern} OR sc.name ILIKE ${pattern} OR c.name ILIKE ${pattern} OR t.description ILIKE ${pattern})`,
    );
  }

  const assetJoin =
    query.q || query.categoryId || sort === "asset"
      ? Prisma.sql`LEFT JOIN asset a ON a.id = t."assetId" AND a."userId" = t."userId"`
      : Prisma.empty;
  const serviceJoin = needsService(query, sort)
    ? Prisma.sql`LEFT JOIN "serviceDetail" sd ON sd."transactionId" = t.id AND sd."userId" = t."userId"
    LEFT JOIN service sv ON sv.id = sd."serviceId" AND sv."userId" = t."userId"
    LEFT JOIN "serviceCategory" sc ON sc.id = sv."serviceCategoryId" AND sc."userId" = t."userId"`
    : Prisma.empty;
  const customerJoin =
    query.q || sort === "customer"
      ? Prisma.sql`LEFT JOIN customer c ON c.id = t."customerId" AND c."userId" = t."userId"`
      : Prisma.empty;

  const catalogJoin = (sort && CATALOG_SORT_JOINS[sort]) || Prisma.empty;

  return Prisma.sql`
    FROM "transaction" t
    ${assetJoin}
    ${serviceJoin}
    ${customerJoin}
    ${catalogJoin}
    WHERE ${Prisma.join(filters, " AND ")}
  `;
}

export function transactionListOrder({ sort, order }: TransactionLocationQuery): Prisma.Sql {
  const direction = order === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;

  if (sort === "occurredOn") {
    return Prisma.sql`t."occurredOn" ${direction}, t.sequence ${direction}`;
  }

  return Prisma.sql`${SORT_COLUMNS[sort]} ${direction} NULLS LAST, t."occurredOn" DESC, t.sequence DESC`;
}

function communityWhere(userId: string, ids: string[] | undefined): Prisma.Sql[] {
  return ids
    ? [
        Prisma.sql`t."customerId" IN (
          SELECT cc."customerId" FROM "customerCommunity" cc
          WHERE cc."userId" = ${userId} AND cc."communityId" IN (${Prisma.join(ids)})
        )`,
      ]
    : [];
}

function needsService(query: TransactionLocationQuery, sort: TransactionSort | undefined): boolean {
  return Boolean(query.q || query.serviceCategoryId || query.status || sort === "asset");
}

function idsWhere(column: Prisma.Sql, ids: string[] | undefined): Prisma.Sql[] {
  return ids ? [Prisma.sql`${column} IN (${Prisma.join(ids)})`] : [];
}
