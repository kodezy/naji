import { Inject, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import { Queue, Worker } from "bullmq";
import type { Redis } from "ioredis";

import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { REDIS } from "../redis/redis.js";
import { MAIL_SENDER, type MailMessage, type MailSender } from "./mail.js";

const QUEUE_NAME = "mail";
const ATTEMPTS = 10;
const CONCURRENCY = 5;

@Injectable()
export class MailQueue implements OnModuleDestroy {
  private readonly logger = new Logger(MailQueue.name);
  private readonly queue: Queue<MailMessage>;
  private readonly workerConnection: Redis;
  private readonly worker: Worker<MailMessage>;

  constructor(
    @Inject(REDIS) redis: Redis,
    @Inject(MAIL_SENDER) sender: MailSender,
    @Inject(APP_CONFIG) { mail }: AppConfig,
  ) {
    this.queue = new Queue(QUEUE_NAME, {
      connection: redis,
      defaultJobOptions: {
        attempts: ATTEMPTS,
        backoff: { type: "exponential", delay: mail.retryDelayMs },
        removeOnComplete: true,
        removeOnFail: true,
      },
    });
    this.workerConnection = redis.duplicate({
      commandTimeout: undefined,
      enableOfflineQueue: true,
      maxRetriesPerRequest: null,
    });
    this.worker = new Worker(QUEUE_NAME, ({ data }) => sender.send(data), {
      connection: this.workerConnection,
      concurrency: CONCURRENCY,
      maxStalledCount: ATTEMPTS,
    });

    this.queue.on("error", (error) => this.logger.error(error.message));
    this.worker.on("error", (error) => this.logger.error(error.message));
    this.worker.on("failed", (job, error) => {
      this.logger.error(
        `Could not send "${job?.data.subject}" (attempt ${job?.attemptsMade} of ${ATTEMPTS})`,
        error.stack,
      );
    });
  }

  async enqueue(message: MailMessage): Promise<void> {
    await this.queue.add("send", message);
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker.close();
    this.workerConnection.disconnect();
  }
}
