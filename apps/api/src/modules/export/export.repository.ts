import { Inject, Injectable } from "@nestjs/common";

import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { openSnapshot, type Snapshot } from "./archive/snapshot.js";

const SNAPSHOT_TIMEOUT_MS = 10 * 60_000;
const SNAPSHOT_MAX_WAIT_MS = 10_000;

@Injectable()
export class ExportRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  readSnapshot<T>(userId: string, read: (snapshot: Snapshot) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => read(await openSnapshot(tx, userId)), {
      isolationLevel: "RepeatableRead",
      timeout: SNAPSHOT_TIMEOUT_MS,
      maxWait: SNAPSHOT_MAX_WAIT_MS,
    });
  }
}
