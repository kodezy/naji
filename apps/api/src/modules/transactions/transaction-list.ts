import { Prisma } from "@naji/database";
import type { TransactionLocationQuery, TransactionSort } from "@naji/schemas";

import { dateRange } from "../../shared/prisma/date-range.js";

const SORT_COLUMNS = {
  asset: Prisma.sql`a.name`,
  customer: Prisma.sql`c.name`,
  occurredOn: Prisma.sql`t."occurredOn"`,
  profit: Prisma.sql`t.profit`,
  quantity: Prisma.sql`t.quantity`,
  total: Prisma.sql`t.total`,
  type: Prisma.sql`t.type`,
  unitPrice: Prisma.sql`t.total::numeric(54, 40) / t.quantity`,
} satisfies Record<TransactionLocationQuery["sort"], Prisma.Sql>;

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
  ];

  if (dates?.gte) {
    filters.push(Prisma.sql`t."occurredOn" >= ${dates.gte}`);
  }

  if (dates?.lte) {
    filters.push(Prisma.sql`t."occurredOn" <= ${dates.lte}`);
  }

  if (query.q) {
    const pattern = `%${query.q}%`;
    filters.push(Prisma.sql`(a.name ILIKE ${pattern} OR c.name ILIKE ${pattern} OR t.description ILIKE ${pattern})`);
  }

  const assetJoin =
    query.q || query.categoryId || sort === "asset"
      ? Prisma.sql`JOIN asset a ON a.id = t."assetId" AND a."userId" = t."userId"`
      : Prisma.empty;
  const customerJoin =
    query.q || sort === "customer"
      ? Prisma.sql`LEFT JOIN customer c ON c.id = t."customerId" AND c."userId" = t."userId"`
      : Prisma.empty;

  return Prisma.sql`
    FROM "transaction" t
    ${assetJoin}
    ${customerJoin}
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

function idsWhere(column: Prisma.Sql, ids: string[] | undefined): Prisma.Sql[] {
  return ids ? [Prisma.sql`${column} IN (${Prisma.join(ids)})`] : [];
}
