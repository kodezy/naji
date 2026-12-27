import type { Prisma } from "@naji/database";
import type { EmailLocale } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { openSnapshot, type Snapshot } from "./archive/snapshot.js";

const SNAPSHOT_TIMEOUT_MS = 10 * 60_000;
const SNAPSHOT_MAX_WAIT_MS = 10_000;

export type NewExport = { id: string; userId: string; locale: EmailLocale; requestedAt: Date };

export type FinishedExport = { expiresAt: Date; byteSize: number; missingAttachments: number };

export type ExportRow = Prisma.ExportGetPayload<object>;

@Injectable()
export class ExportRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  find(userId: string) {
    return this.prisma.export.findUnique({ where: { userId } });
  }

  findPending(id: string) {
    return this.prisma.export.findUnique({ where: { id, status: "PENDING" } });
  }

  async exists(id: string): Promise<boolean> {
    return (await this.prisma.export.count({ where: { id } })) > 0;
  }

  async start(next: NewExport): Promise<{ replacedId: string | null }> {
    return this.prisma.$transaction(async (tx) => {
      const [finished] = await tx.$queryRaw<{ id: string }[]>`
        DELETE FROM "export" WHERE "userId" = ${next.userId} AND "status" <> 'PENDING' RETURNING "id"
      `;

      await tx.export.createMany({ data: next, skipDuplicates: true });

      return { replacedId: finished?.id ?? null };
    });
  }

  async finish(id: string, result: FinishedExport): Promise<boolean> {
    const { count } = await this.prisma.export.updateMany({
      where: { id, status: "PENDING" },
      data: { ...result, status: "READY" },
    });

    return count === 1;
  }

  async fail(id: string): Promise<{ userId: string } | undefined> {
    const [failed] = await this.prisma.export.updateManyAndReturn({
      where: { id, status: "PENDING" },
      data: { status: "FAILED" },
      select: { userId: true },
    });

    return failed;
  }

  findExpired(now: Date) {
    return this.prisma.export.findMany({
      where: { status: "READY", expiresAt: { lte: now } },
      select: { id: true, userId: true },
    });
  }

  async removeExpired(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.export.deleteMany({
      where: { id, status: "READY", expiresAt: { lte: now } },
    });

    return count === 1;
  }

  async pendingIds(): Promise<string[]> {
    const pending = await this.prisma.export.findMany({ where: { status: "PENDING" }, select: { id: true } });

    return pending.map(({ id }) => id);
  }

  readSnapshot<T>(userId: string, read: (snapshot: Snapshot) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => read(await openSnapshot(tx, userId)), {
      isolationLevel: "RepeatableRead",
      timeout: SNAPSHOT_TIMEOUT_MS,
      maxWait: SNAPSHOT_MAX_WAIT_MS,
    });
  }
}
