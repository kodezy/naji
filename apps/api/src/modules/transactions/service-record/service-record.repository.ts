import type { Prisma } from "@naji/database";
import type { ServicePricing, ServiceStatus } from "@naji/schemas";
import { Injectable } from "@nestjs/common";

import { TRANSACTION_INCLUDE } from "../transaction.mapper.js";

type Tx = Prisma.TransactionClient;

export type ServiceRow = {
  gameId: string;
  accountId: string | null;
  serverId: string | null;
  customerId: string | null;
  serviceId: string;
  status: ServiceStatus;
  pricing: ServicePricing;
  price: string;
  billableMinutes: number | null;
  startedAt: Date;
  completedAt: Date | null;
  description: string | null;
  total: string | null;
};

@Injectable()
export class ServiceRecordRepository {
  findGame(tx: Tx, userId: string, id: string) {
    return tx.game.findFirst({ where: { id, userId }, select: { id: true } });
  }

  findService(tx: Tx, userId: string, id: string) {
    return tx.service.findFirst({ where: { id, userId }, select: { id: true, gameId: true } });
  }

  findServiceType(tx: Tx, userId: string, id: string) {
    return tx.serviceType.findFirst({ where: { id, userId }, select: { id: true, gameId: true } });
  }

  createService(tx: Tx, userId: string, gameId: string, serviceTypeId: string, name: string) {
    return tx.service.create({ data: { userId, gameId, serviceTypeId, name }, select: { id: true } });
  }

  findAccount(tx: Tx, userId: string, id: string) {
    return tx.account.findFirst({ where: { id, userId }, select: { id: true, gameId: true } });
  }

  findServer(tx: Tx, userId: string, id: string) {
    return tx.server.findFirst({ where: { id, userId }, select: { id: true, gameId: true } });
  }

  async customerExists(tx: Tx, userId: string, id: string) {
    return (await tx.customer.findFirst({ where: { id, userId }, select: { id: true } })) !== null;
  }

  create(tx: Tx, userId: string, row: ServiceRow) {
    return tx.transaction.create({
      data: {
        userId,
        recordKind: "SERVICE",
        ...parentData(row),
        serviceDetail: { create: { userId, ...detailData(row) } },
      },
      include: TRANSACTION_INCLUDE,
    });
  }

  update(tx: Tx, id: string, row: ServiceRow) {
    return tx.transaction.update({
      where: { id },
      data: { ...parentData(row), serviceDetail: { update: detailData(row) } },
      include: TRANSACTION_INCLUDE,
    });
  }
}

function parentData(row: ServiceRow) {
  return {
    gameId: row.gameId,
    accountId: row.accountId,
    serverId: row.serverId,
    customerId: row.customerId,
    occurredOn: row.completedAt ?? row.startedAt,
    description: row.description,
    total: row.total,
    profit: row.total,
  };
}

function detailData(row: ServiceRow) {
  return {
    serviceId: row.serviceId,
    status: row.status,
    pricing: row.pricing,
    price: row.price,
    billableMinutes: row.billableMinutes,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  };
}
