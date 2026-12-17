import { randomUUID } from "node:crypto";

import { apiErrorSchema, assetTransactionSchema, transactionMediaSchema } from "@naji/schemas";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { attach, getBytes, testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postTransaction,
  signUp,
  transactionBody,
} from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { StorageService } from "../../../shared/storage/storage.service.js";

const testBucket = process.env.S3_BUCKET_TEST;

async function photo(format: "jpeg" | "png" | "webp" = "jpeg"): Promise<Buffer> {
  const image = sharp({ create: { width: 12, height: 8, channels: 3, background: { r: 80, g: 120, b: 40 } } });

  if (format === "png") {
    return image.png().toBuffer();
  }

  if (format === "webp") {
    return image.webp().toBuffer();
  }

  return image.jpeg().toBuffer();
}

describe("transaction media HTTP", () => {
  const ready = testApp();
  let storage!: StorageService;

  beforeAll(async () => {
    if (!testBucket) {
      throw new Error("S3_BUCKET_TEST is required for media tests");
    }

    const { app } = await ready;
    storage = app.get(StorageService);
    await storage.ensureBucket(testBucket);
  });

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function fixture(): Promise<LedgerFixture> {
    return createLedgerFixture((await ready).app);
  }

  async function created(f: LedgerFixture) {
    const response = await postTransaction(f);

    expect(response.status).toBe(201);

    return assetTransactionSchema.parse(response.body);
  }

  it("returns an empty media array on JSON create and idempotent replay", async () => {
    const f = await fixture();
    const key = randomUUID();
    const body = transactionBody(f);
    const first = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(body);
    const second = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(body);

    expect(assetTransactionSchema.parse(first.body).media).toEqual([]);
    expect(assetTransactionSchema.parse(second.body).media).toEqual([]);
    expect(second.body).toEqual(first.body);
  });

  it("stores three photos and refuses a fourth", async () => {
    const f = await fixture();
    const tx = await created(f);
    const url = `/api/transactions/${tx.id}/media`;
    const jpeg = await photo();
    const png = await photo("png");
    const webp = await photo("webp");

    const first = await attach(f.agent, url, jpeg);
    const second = await attach(f.agent, url, png, { filename: "shot.png", contentType: "image/png" });
    const third = await attach(f.agent, url, webp, { filename: "shot.webp", contentType: "image/webp" });
    const fourth = await attach(f.agent, url, jpeg);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(third.status).toBe(201);
    expect(transactionMediaSchema.parse(first.body)).toEqual({
      id: first.body.id,
      url: `/api/transactions/${tx.id}/media/${first.body.id}`,
    });
    expect(fourth.status).toBe(422);
    expect(apiErrorSchema.parse(fourth.body).code).toBe("MEDIA_LIMIT");

    const listed = assetTransactionSchema.parse((await f.agent.get(`/api/transactions/${tx.id}`)).body);

    expect(listed.media).toHaveLength(3);
    expect(listed.media.map(({ id }) => id)).toEqual([first.body.id, second.body.id, third.body.id]);
  });

  it("rejects a bad type and an oversized file", async () => {
    const f = await fixture();
    const tx = await created(f);
    const url = `/api/transactions/${tx.id}/media`;
    const gif = await attach(f.agent, url, Buffer.from("GIF89a"), { filename: "x.gif", contentType: "image/gif" });
    const huge = await attach(f.agent, url, Buffer.alloc(5 * 1024 * 1024 + 1));

    expect(gif.status).toBe(422);
    expect(apiErrorSchema.parse(gif.body).code).toBe("INVALID_MEDIA");
    expect(huge.status).toBe(422);
    expect(apiErrorSchema.parse(huge.body).code).toBe("INVALID_MEDIA");
  });

  it("streams stored JPEG bytes and hides another user's media", async () => {
    const f = await fixture();
    const tx = await created(f);
    const uploaded = await attach(f.agent, `/api/transactions/${tx.id}/media`, await photo());
    const media = transactionMediaSchema.parse(uploaded.body);
    const image = await getBytes(f.agent, media.url);
    const stranger = await signUp((await ready).app, "other@mail.com");
    const stolenGet = await stranger.get(media.url);
    const stolenPost = await attach(stranger, `/api/transactions/${tx.id}/media`, await photo());
    const stolenDelete = await stranger.delete(`/api/transactions/${tx.id}/media/${media.id}`);

    expect(uploaded.status).toBe(201);
    expect(image.status).toBe(200);
    expect(image.headers["content-type"]).toMatch(/^image\/jpeg/);
    expect(image.body.subarray(0, 2).equals(Buffer.from([0xff, 0xd8]))).toBe(true);
    expect(stolenGet.status).toBe(404);
    expect(stolenPost.status).toBe(404);
    expect(stolenDelete.status).toBe(404);
  });

  it("deletes a photo object then the row", async () => {
    const { app } = await ready;
    const f = await fixture();
    const tx = await created(f);
    const uploaded = transactionMediaSchema.parse(
      (await attach(f.agent, `/api/transactions/${tx.id}/media`, await photo())).body,
    );
    const row = await app.get(PrismaService).transactionMedia.findUniqueOrThrow({ where: { id: uploaded.id } });
    const removed = await f.agent.delete(uploaded.url);
    const gone = await f.agent.get(uploaded.url);

    expect(removed.status).toBe(204);
    expect(gone.status).toBe(404);
    expect(await app.get(PrismaService).transactionMedia.findUnique({ where: { id: uploaded.id } })).toBeNull();
    await expect(storage.get(testBucket as string, row.storageKey)).rejects.toMatchObject({ name: "NoSuchKey" });
  });

  it("keeps the media row when object delete fails", async () => {
    const { app } = await ready;
    const f = await fixture();
    const tx = await created(f);
    const uploaded = transactionMediaSchema.parse(
      (await attach(f.agent, `/api/transactions/${tx.id}/media`, await photo())).body,
    );
    const row = await app.get(PrismaService).transactionMedia.findUniqueOrThrow({ where: { id: uploaded.id } });

    vi.spyOn(storage, "delete").mockImplementation(async () => {
      throw new Error("s3 unavailable");
    });

    const removed = await f.agent.delete(uploaded.url);
    const kept = await app.get(PrismaService).transactionMedia.findUnique({ where: { id: uploaded.id } });

    expect(removed.status).toBe(500);
    expect(kept).not.toBeNull();
    await expect(storage.get(testBucket as string, row.storageKey)).resolves.toBeTruthy();
  });

  it("deletes objects when the transaction is deleted", async () => {
    const { app } = await ready;
    const f = await fixture();
    const tx = await created(f);
    const uploaded = transactionMediaSchema.parse(
      (await attach(f.agent, `/api/transactions/${tx.id}/media`, await photo())).body,
    );
    const row = await app.get(PrismaService).transactionMedia.findUniqueOrThrow({ where: { id: uploaded.id } });
    const removed = await f.agent.delete(`/api/transactions/${tx.id}`);

    expect(removed.status).toBe(204);
    expect(await app.get(PrismaService).transaction.findUnique({ where: { id: tx.id } })).toBeNull();
    await expect(storage.get(testBucket as string, row.storageKey)).rejects.toMatchObject({ name: "NoSuchKey" });
  });

  it("still deletes the transaction when object delete fails", async () => {
    const { app } = await ready;
    const f = await fixture();
    const tx = await created(f);
    const uploaded = transactionMediaSchema.parse(
      (await attach(f.agent, `/api/transactions/${tx.id}/media`, await photo())).body,
    );
    const keptKey = (await app.get(PrismaService).transactionMedia.findUniqueOrThrow({ where: { id: uploaded.id } }))
      .storageKey;

    vi.spyOn(storage, "delete").mockImplementation(async () => {
      throw new Error("s3 unavailable");
    });

    const removed = await f.agent.delete(`/api/transactions/${tx.id}`);

    expect(removed.status).toBe(204);
    expect(await app.get(PrismaService).transaction.findUnique({ where: { id: tx.id } })).toBeNull();
    await expect(storage.get(testBucket as string, keptKey)).resolves.toBeTruthy();

    vi.restoreAllMocks();
    await storage.delete(testBucket as string, keptKey);
  });
});
