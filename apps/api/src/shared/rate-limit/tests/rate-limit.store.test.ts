import { randomUUID } from "node:crypto";

import type { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { loadTestConfig } from "../../../../test/support/http.js";
import { connectRedis } from "../../redis/redis.js";
import { RateLimitStore } from "../rate-limit.store.js";

const LIMIT = 5;
const WINDOW_MS = 60_000;

describe("RateLimitStore", () => {
  let redis: Redis;
  let store: RateLimitStore;

  beforeAll(async () => {
    redis = await connectRedis(loadTestConfig().redisUrl);
    store = new RateLimitStore(redis);
  });

  afterAll(() => {
    redis.disconnect();
  });

  it("lets exactly the limit through when requests arrive together", async () => {
    const key = randomUUID();
    const records = await Promise.all(Array.from({ length: 20 }, () => store.increment(key, WINDOW_MS, LIMIT)));

    expect(records.filter(({ isBlocked }) => !isBlocked)).toHaveLength(LIMIT);
    expect(records.at(-1)).toMatchObject({ totalHits: 20, isBlocked: true, timeToBlockExpire: 60 });
  });

  it("opens again when the window ends, even if blocked requests kept coming", async () => {
    const key = randomUUID();
    const windowMs = 300;

    await store.increment(key, windowMs, 1);

    await vi.waitFor(
      async () => expect(await store.increment(key, windowMs, 1)).toMatchObject({ totalHits: 1, isBlocked: false }),
      { timeout: 2_000, interval: 50 },
    );
  });

  it("tells Better Auth how long to wait only after the limit", async () => {
    const key = randomUUID();
    const rule = { window: 60, max: 1 };

    expect(await store.consume(key, rule)).toEqual({ allowed: true, retryAfter: null });
    expect(await store.consume(key, rule)).toEqual({ allowed: false, retryAfter: 60 });
  });
});
