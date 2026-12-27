import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { type Job, Queue, Worker } from "bullmq";
import type { Redis } from "ioredis";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { REDIS } from "../../shared/redis/redis.js";
import { ExportService } from "./export.service.js";

const QUEUE_NAME = "export";
const EXPORT_JOB = "export";
const SWEEP_JOB = "sweep";
const SWEEP_SCHEDULER = "hourly-sweep";
const SWEEP_INTERVAL_MS = 60 * 60_000;
const ATTEMPTS = 3;

type ExportJob = { exportId?: string };

@Injectable()
export class ExportQueue implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ExportQueue.name);
  private readonly queue: Queue<ExportJob>;
  private readonly workerConnection: Redis;
  private readonly worker: Worker<ExportJob>;

  constructor(
    @Inject(REDIS) redis: Redis,
    @Inject(ExportService) private readonly exports: ExportService,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    this.queue = new Queue(QUEUE_NAME, {
      connection: redis,
      defaultJobOptions: {
        attempts: ATTEMPTS,
        backoff: { type: "exponential", delay: config.export.retryDelayMs },
        removeOnComplete: true,
        removeOnFail: true,
      },
    });
    this.workerConnection = redis.duplicate({
      commandTimeout: undefined,
      enableOfflineQueue: true,
      maxRetriesPerRequest: null,
    });
    this.worker = new Worker(QUEUE_NAME, (job) => this.process(job), {
      connection: this.workerConnection,
      maxStalledCount: ATTEMPTS,
    });

    this.queue.on("error", (error) => this.logger.error(error.message));
    this.worker.on("error", (error) => this.logger.error(error.message));
    this.worker.on("failed", (job, error) => void this.onFailed(job, error));
  }

  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(SWEEP_SCHEDULER, { every: SWEEP_INTERVAL_MS }, { name: SWEEP_JOB });
    await this.queue.add(SWEEP_JOB, {});
  }

  async enqueue(exportId: string): Promise<void> {
    await this.queue.add(EXPORT_JOB, { exportId }, { jobId: exportId });
  }

  async sweep(): Promise<void> {
    await this.exports.expire();

    for (const id of await this.exports.pendingIds()) {
      await this.enqueue(id);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker.close(true);
    this.workerConnection.disconnect();
  }

  private async process({ data: { exportId } }: Job<ExportJob>): Promise<void> {
    await (exportId ? this.exports.run(exportId) : this.sweep());
  }

  private async onFailed(job: Job<ExportJob> | undefined, error: Error): Promise<void> {
    const { exportId } = job?.data ?? {};

    this.logger.error(`${exportId ? `Export ${exportId}` : "Sweep"} failed`, error.stack);

    if (!exportId || !job?.finishedOn) {
      return;
    }

    try {
      await this.exports.fail(exportId);
    } catch (cause) {
      this.logger.error(`Could not record the failure of export ${exportId}: ${String(cause)}`);
    }
  }
}
