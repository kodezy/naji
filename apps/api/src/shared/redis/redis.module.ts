import { Global, Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import type { Redis } from "ioredis";

import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { connectRedis, REDIS } from "./redis.js";

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [APP_CONFIG],
      useFactory: ({ redisUrl }: AppConfig) => connectRedis(redisUrl),
    },
  ],
  exports: [REDIS],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  onApplicationShutdown(): void {
    this.redis.disconnect();
  }
}
