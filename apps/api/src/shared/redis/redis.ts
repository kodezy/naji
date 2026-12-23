import { Logger } from "@nestjs/common";
import { Redis } from "ioredis";

export const REDIS = Symbol("REDIS");

const COMMAND_TIMEOUT_MS = 2_000;

const logger = new Logger("Redis");

export async function connectRedis(url: string): Promise<Redis> {
  const redis = new Redis(url, {
    lazyConnect: true,
    enableOfflineQueue: false,
    commandTimeout: COMMAND_TIMEOUT_MS,
  });

  redis.on("error", (error) => logger.error(error.message));
  await redis.connect();

  return redis;
}
