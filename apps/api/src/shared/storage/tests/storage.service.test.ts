import { randomUUID } from "node:crypto";
import { buffer } from "node:stream/consumers";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { loadConfig } from "../../config/config.js";
import { StorageService } from "../storage.service.js";

const testBucket = process.env.S3_BUCKET_TEST;

describe("StorageService", () => {
  let storage!: StorageService;
  const keys: string[] = [];

  beforeAll(async () => {
    if (!testBucket) {
      throw new Error("S3_BUCKET_TEST is required for storage tests");
    }

    const config = loadConfig({
      DATABASE_URL: "postgresql://u:p@localhost:5432/db",
      BETTER_AUTH_SECRET: "a".repeat(32),
      BETTER_AUTH_URL: "http://localhost:5173",
      TRUSTED_ORIGINS: "http://localhost:5173",
      ...process.env,
    });

    if (testBucket === config.s3.bucket) {
      throw new Error("S3_BUCKET_TEST must not equal S3_BUCKET");
    }

    storage = new StorageService(config);
    await storage.ensureBucket(testBucket);
  });

  afterEach(async () => {
    while (keys.length > 0) {
      const key = keys.pop();

      if (key !== undefined) {
        await storage.delete(testBucket as string, key);
      }
    }
  });

  afterAll(async () => {
    await storage.onModuleDestroy();
  });

  it("puts bytes and gets them back", async () => {
    const key = `storage-test/${randomUUID()}`;
    const body = new TextEncoder().encode("naji-storage");

    keys.push(key);
    await storage.put(testBucket as string, key, body, "text/plain");

    const got = await storage.get(testBucket as string, key);

    expect(Buffer.from(got).equals(Buffer.from(body))).toBe(true);
  });

  it("deletes an object so a later get fails", async () => {
    const key = `storage-test/${randomUUID()}`;
    const body = new TextEncoder().encode("to-delete");

    await storage.put(testBucket as string, key, body, "text/plain");
    await storage.delete(testBucket as string, key);

    await expect(storage.get(testBucket as string, key)).rejects.toMatchObject({ name: "NoSuchKey" });
  });

  it("throws for a missing key", async () => {
    await expect(storage.get(testBucket as string, `storage-test/missing-${randomUUID()}`)).rejects.toMatchObject({
      name: "NoSuchKey",
    });
  });

  it("reads an object as a stream", async () => {
    const key = `storage-test/${randomUUID()}`;
    const bytes = Buffer.from("receipt");

    keys.push(key);
    await storage.put(testBucket as string, key, bytes, "text/plain");

    const body = await storage.getStream(testBucket as string, key);

    expect(await buffer(body)).toEqual(bytes);
  });
});
