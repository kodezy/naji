import { execSync } from "node:child_process";

import { Redis } from "ioredis";

import { ensureTestStorageEnv } from "./test-env.js";

export default async function setup(): Promise<void> {
  ensureTestStorageEnv();

  const { DATABASE_URL_TEST, REDIS_URL, REDIS_URL_TEST } = process.env;

  if (!DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST is required to run tests");
  }

  if (!REDIS_URL_TEST || REDIS_URL_TEST === REDIS_URL) {
    throw new Error("REDIS_URL_TEST is required and must not equal REDIS_URL");
  }

  execSync("pnpm --filter @naji/database db:deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: DATABASE_URL_TEST },
  });

  await flushRedis(REDIS_URL_TEST);
}

async function flushRedis(url: string): Promise<void> {
  const redis = new Redis(url);

  await redis.flushdb();
  redis.disconnect();
}
