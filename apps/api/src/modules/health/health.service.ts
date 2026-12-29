import { setTimeout } from "node:timers/promises";

import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Redis } from "ioredis";

import { unavailable } from "../../shared/http/app-error.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { REDIS } from "../../shared/redis/redis.js";

const ANSWER_TIMEOUT_MS = 2_000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async check(): Promise<void> {
    const deadline = new AbortController();

    const timeout = setTimeout(ANSWER_TIMEOUT_MS, undefined, { signal: deadline.signal }).then(() => {
      throw new Error("The dependencies did not answer in time");
    });

    try {
      await Promise.race([Promise.all([this.prisma.$queryRaw`SELECT 1`, this.redis.ping()]), timeout]);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
      throw unavailable();
    } finally {
      deadline.abort();
    }
  }
}
