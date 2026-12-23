import { Inject, Injectable } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
import type { Redis } from "ioredis";

import { REDIS } from "../redis/redis.js";

const KEY_PREFIX = "rate-limit:";

const HIT_SCRIPT = `
  local hits = redis.call("INCR", KEYS[1])
  redis.call("PEXPIRE", KEYS[1], ARGV[1], "NX")
  return { hits, redis.call("PTTL", KEYS[1]) }
`;

type ThrottlerRecord = Awaited<ReturnType<ThrottlerStorage["increment"]>>;
type AuthRule = { window: number; max: number };
type AuthDecision = { allowed: boolean; retryAfter: number | null };

@Injectable()
export class RateLimitStore implements ThrottlerStorage {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async increment(key: string, ttlMs: number, limit: number): Promise<ThrottlerRecord> {
    const { hits, resetSec } = await this.hit(key, ttlMs);
    const isBlocked = hits > limit;

    return { totalHits: hits, timeToExpire: resetSec, isBlocked, timeToBlockExpire: isBlocked ? resetSec : 0 };
  }

  async consume(key: string, { window, max }: AuthRule): Promise<AuthDecision> {
    const { hits, resetSec } = await this.hit(key, window * 1000);
    const allowed = hits <= max;

    return { allowed, retryAfter: allowed ? null : resetSec };
  }

  private async hit(key: string, windowMs: number): Promise<{ hits: number; resetSec: number }> {
    const [hits, resetMs] = (await this.redis.eval(HIT_SCRIPT, 1, KEY_PREFIX + key, windowMs)) as [number, number];

    return { hits, resetSec: Math.ceil(resetMs / 1000) };
  }
}
