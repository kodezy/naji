import { Inject, Injectable, Logger, type MessageEvent, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import type { Redis } from "ioredis";
import { merge, type Observable, Subject, timer } from "rxjs";
import { filter, map, takeUntil } from "rxjs/operators";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { REDIS } from "../../shared/redis/redis.js";

const CHANNEL = "realtime";

@Injectable()
export class RealtimeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly subscriber: Redis;
  private readonly changedUsers = new Subject<string>();
  private readonly shutdown = new Subject<void>();

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(REDIS) private readonly redis: Redis,
  ) {
    this.subscriber = redis.duplicate();
    this.subscriber.on("error", (error) => this.logger.error(error.message));
    this.subscriber.on("message", (_channel, userId) => this.changedUsers.next(userId));
  }

  async onModuleInit(): Promise<void> {
    await this.subscriber.connect();
    await this.subscriber.subscribe(CHANNEL);
  }

  onModuleDestroy(): void {
    this.shutdown.next();
    this.subscriber.disconnect();
  }

  notify(userId: string): void {
    this.redis.publish(CHANNEL, userId).catch((error: unknown) => {
      this.logger.error("Could not publish a change", error instanceof Error ? error.stack : String(error));
    });
  }

  stream(userId: string): Observable<MessageEvent> {
    const { heartbeatMs, lifetimeMs } = this.config.realtime;
    const changes = this.changedUsers.pipe(
      filter((changedUserId) => changedUserId === userId),
      map((): MessageEvent => ({ data: "change" })),
    );
    const heartbeat = timer(heartbeatMs, heartbeatMs).pipe(map((): MessageEvent => ({ type: "heartbeat", data: "" })));

    return merge(changes, heartbeat).pipe(takeUntil(merge(timer(lifetimeMs), this.shutdown)));
  }
}
