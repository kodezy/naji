import { randomBytes, randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { buffer } from "node:stream/consumers";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { loadConfig } from "../../config/config.js";
import { isMissingObject, StorageService } from "../storage.service.js";

const testBucket = process.env.S3_BUCKET_TEST;

const MEBIBYTE = 1024 * 1024;
const PART_BYTES = 8 * MEBIBYTE;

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

  it("round-trips a stream larger than one upload part", async () => {
    const key = `storage-test/${randomUUID()}`;
    const bytes = randomBytes(PART_BYTES + MEBIBYTE);

    keys.push(key);

    const written = await storage.putStream(
      testBucket as string,
      key,
      Readable.from([bytes.subarray(0, MEBIBYTE), bytes.subarray(MEBIBYTE)]),
      "application/zip",
    );

    const stored = await storage.getStream(testBucket as string, key);

    expect(written).toBe(bytes.length);
    expect(stored.byteSize).toBe(bytes.length);
    expect((await buffer(stored.body)).equals(bytes)).toBe(true);
  });

  it.each([1, 3])("stores nothing when the source fails after %i parts", async (parts) => {
    const key = `storage-test/${randomUUID()}`;

    async function* failing() {
      for (let part = 0; part < parts; part++) {
        yield randomBytes(PART_BYTES);
      }

      throw new Error("source failed");
    }

    await expect(
      storage.putStream(testBucket as string, key, Readable.from(failing()), "application/zip"),
    ).rejects.toThrow("source failed");

    const missing = await storage.getStream(testBucket as string, key).catch((error: unknown) => error);

    expect(isMissingObject(missing)).toBe(true);
  });
});
