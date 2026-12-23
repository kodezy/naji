import { Queue, Worker } from "bullmq";
import type { Redis } from "ioredis";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { loadTestConfig } from "../../../../test/support/http.js";
import { connectRedis } from "../../redis/redis.js";
import type { MailMessage } from "../mail.js";
import { MailQueue } from "../mail-queue.js";

const MESSAGE: MailMessage = {
  to: "player@mail.com",
  subject: "Reset your Naji password",
  html: "<a href='http://localhost:5173/secret-link'>Reset</a>",
  text: "http://localhost:5173/secret-link",
};

describe("MailQueue", () => {
  const open: MailQueue[] = [];
  let redis: Redis;

  beforeAll(async () => {
    redis = await connectRedis(loadTestConfig().redisUrl);
  });

  afterEach(async () => {
    await Promise.all(open.splice(0).map((queue) => queue.onModuleDestroy()));
    await redis.flushdb();
  });

  afterAll(() => {
    redis.disconnect();
  });

  function startQueue(send: (message: MailMessage) => Promise<void>, retryDelayMs = 1): MailQueue {
    const config = loadTestConfig();

    config.mail.retryDelayMs = retryDelayMs;

    const queue = new MailQueue(redis, { send }, config);

    open.push(queue);

    return queue;
  }

  async function storedJobs(): Promise<string[]> {
    return (await redis.keys("bull:mail:*")).filter((key) => /:\d+$/.test(key));
  }

  it("retries a refused email until the provider accepts it, then forgets it", async () => {
    const send = vi
      .fn<(message: MailMessage) => Promise<void>>()
      .mockRejectedValueOnce(new Error("SMTP unavailable"))
      .mockRejectedValueOnce(new Error("SMTP unavailable"))
      .mockResolvedValue(undefined);

    await startQueue(send).enqueue(MESSAGE);

    await vi.waitFor(async () => {
      expect(send.mock.calls).toEqual([[MESSAGE], [MESSAGE], [MESSAGE]]);
      expect(await storedJobs()).toEqual([]);
    });
  });

  it("delivers after a restart an email the previous process could not send", async () => {
    const refused = vi.fn(async () => {
      throw new Error("SMTP unavailable");
    });
    const stopped = startQueue(refused, 200);

    await stopped.enqueue(MESSAGE);
    await vi.waitFor(() => expect(refused).toHaveBeenCalledTimes(1));
    await stopped.onModuleDestroy();

    const send = vi.fn(async (_message: MailMessage) => {});

    startQueue(send);

    await vi.waitFor(() => expect(send.mock.calls).toEqual([[MESSAGE]]), { timeout: 5_000 });
  });

  it("delivers an email after two processes died while sending it", async () => {
    const connection = redis.duplicate({ enableOfflineQueue: true, maxRetriesPerRequest: null });
    const crashed = new Worker<MailMessage>("mail", null, { connection, autorun: false });
    const { id = "" } = await new Queue<MailMessage>("mail", { connection: redis }).add("send", MESSAGE);

    await crashed.getNextJob("crashed");
    await crashed.close(true);
    connection.disconnect();

    await redis.hset(`bull:mail:${id}`, "stc", 1);
    await redis.del(`bull:mail:${id}:lock`);
    await redis.sadd("bull:mail:stalled", id);

    const send = vi.fn(async (_message: MailMessage) => {});

    startQueue(send);

    await vi.waitFor(() => expect(send.mock.calls).toEqual([[MESSAGE]]), { timeout: 5_000 });
  });

  it("gives up after ten attempts and keeps no link in Redis", async () => {
    const refused = vi.fn(async () => {
      throw new Error("SMTP unavailable");
    });

    await startQueue(refused).enqueue(MESSAGE);

    await vi.waitFor(
      async () => {
        expect(refused).toHaveBeenCalledTimes(10);
        expect(await storedJobs()).toEqual([]);
      },
      { timeout: 10_000 },
    );
  }, 15_000);
});
