import { randomUUID } from "node:crypto";

import {
  apiErrorSchema,
  assetTransactionSchema,
  attachmentUsageSchema,
  storageLimitErrorSchema,
  transactionMediaSchema,
} from "@naji/schemas";
import { Logger } from "@nestjs/common";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { attach, getBytes, newAgent, testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
  signUp,
  transactionBody,
} from "../../../../test/support/ledger-fixture.js";
import { queueBehindUsers } from "../../../../test/support/locks.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { StorageService } from "../../../shared/storage/storage.service.js";
import { TransactionMediaRepository } from "../media/transaction-media.repository.js";
import { TransactionMediaService } from "../media/transaction-media.service.js";

const testBucket = process.env.S3_BUCKET_TEST;
const FIVE_MIB = 5 * 1024 * 1024;
const MAX_BYTE_SIZE = 2 ** 31 - 1;
const STORAGE_LIMIT_BYTES = 64 * 1024 * 1024;

async function image(format: "jpeg" | "png" | "webp" = "jpeg"): Promise<Buffer> {
  const base = sharp({ create: { width: 12, height: 8, channels: 3, background: { r: 80, g: 120, b: 40 } } });

  if (format === "png") {
    return base.png().toBuffer();
  }

  if (format === "webp") {
    return base.webp().toBuffer();
  }

  return base.jpeg().toBuffer();
}

function plainPng(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: "#507828" } })
    .png()
    .toBuffer();
}

const text = (content: string) => Buffer.from(content, "utf8");

describe("transaction attachments HTTP", () => {
  const ready = testApp((config) => {
    config.attachments.storageLimitBytes = STORAGE_LIMIT_BYTES;
  });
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

  const kinds = {
    asset: async (f: LedgerFixture) => assetTransactionSchema.parse((await postTransaction(f)).body).id,
    service: async (f: LedgerFixture) => (await postService(f)).body.id as string,
  };

  const mediaUrl = (id: string) => `/api/transactions/${id}/media`;

  async function rowOf(id: string) {
    return (await ready).app.get(PrismaService).transactionMedia.findUniqueOrThrow({ where: { id } });
  }

  async function seedMedia(transactionId: string, byteSize: number | null, uploadOperationId?: string) {
    const prisma = (await ready).app.get(PrismaService);
    const { userId } = await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } });
    const position = await prisma.transactionMedia.count({ where: { transactionId } });

    return prisma.transactionMedia.create({
      data: {
        userId,
        transactionId,
        position,
        storageKey: `seed/${randomUUID()}`,
        filename: "seed.txt",
        mediaType: "text/plain; charset=utf-8",
        byteSize,
        uploadOperationId,
      },
    });
  }

  it("returns an empty media array on JSON create and idempotent replay", async () => {
    const f = await fixture();
    const key = randomUUID();
    const body = transactionBody(f);
    const first = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(body);
    const second = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(body);

    expect(assetTransactionSchema.parse(first.body).media).toEqual([]);
    expect(second.body).toEqual(first.body);
  });

  it("accepts a 50 megapixel image and refuses a larger one", { timeout: 20_000 }, async () => {
    const f = await fixture();
    const id = await kinds.asset(f);
    const largest = await attach(f.agent, mediaUrl(id), await plainPng(8160, 6120), { filename: "largest.png" });
    const over = await attach(f.agent, mediaUrl(id), await plainPng(8200, 6120), { filename: "over.png" });
    const rows = await (await ready).app.get(PrismaService).transactionMedia.findMany();

    expect(largest.status).toBe(201);
    expect(over.status).toBe(422);
    expect(over.body).toMatchObject({ code: "INVALID_MEDIA", details: { reason: "invalid-content" } });
    expect(rows.map(({ filename }) => filename)).toEqual(["largest.png"]);
  });

  it("stores valid images sent together with corrupt ones", async () => {
    const f = await fixture();
    const id = await kinds.asset(f);
    const valid = await image("png");
    const files = [valid.subarray(0, 40), valid, valid.subarray(0, 40), valid];
    const results = await Promise.all(
      files.map((data, n) => attach(f.agent, mediaUrl(id), data, { filename: `${n}.png` })),
    );

    expect(results.map(({ status }) => status)).toEqual([422, 201, 422, 201]);
  });

  describe("storage limit", () => {
    it("stores a file that lands exactly on the limit and refuses one byte more", async () => {
      const prisma = (await ready).app.get(PrismaService);
      const f = await fixture();
      const id = await kinds.asset(f);

      await seedMedia(id, null);
      await seedMedia(id, STORAGE_LIMIT_BYTES - 4);

      const put = vi.spyOn(storage, "put");
      const over = await attach(f.agent, mediaUrl(id), text("12345"), { filename: "over.txt" });

      expect(over.status).toBe(422);
      expect(storageLimitErrorSchema.parse(over.body).details).toEqual({ limitBytes: STORAGE_LIMIT_BYTES });
      expect(put).not.toHaveBeenCalled();
      expect(await prisma.transactionMedia.count()).toBe(2);
      expect((await f.agent.get(`/api/transactions/${id}`)).status).toBe(200);

      const exact = await attach(f.agent, mediaUrl(id), text("1234"), { filename: "exact.txt" });

      expect(exact.status).toBe(201);
    });

    it("accepts the refused file after another is deleted", async () => {
      const f = await fixture();
      const id = await kinds.asset(f);
      const seeded = await seedMedia(id, STORAGE_LIMIT_BYTES);

      expect((await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })).status).toBe(422);
      expect((await f.agent.delete(`${mediaUrl(id)}/${seeded.id}`)).status).toBe(204);
      expect((await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })).status).toBe(201);
    });

    it("does not count the files of another user", async () => {
      const f = await fixture();
      const other = await createLedgerFixture((await ready).app, "other@mail.com");

      await seedMedia(await kinds.asset(other), STORAGE_LIMIT_BYTES);

      const response = await attach(f.agent, mediaUrl(await kinds.asset(f)), text("a"), { filename: "a.txt" });

      expect(response.status).toBe(201);
    });

    it("refuses an upload from a user already far above the limit", async () => {
      const f = await fixture();
      const id = await kinds.asset(f);

      await seedMedia(id, MAX_BYTE_SIZE);
      await seedMedia(id, MAX_BYTE_SIZE);

      const response = await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" });

      expect(response.status).toBe(422);
      expect(response.body.code).toBe("STORAGE_LIMIT");
    });

    it("replays the upload that filled the storage", async () => {
      const f = await fixture();
      const id = await kinds.asset(f);
      const operationId = randomUUID();
      const seeded = await seedMedia(id, STORAGE_LIMIT_BYTES, operationId);
      const retry = await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt", operationId });

      expect(retry.status).toBe(201);
      expect(retry.body.id).toBe(seeded.id);
    });

    it("reports the bytes stored by the person who asks", async () => {
      const app = (await ready).app;
      const f = await fixture();
      const other = await createLedgerFixture(app, "other@mail.com");
      const id = await kinds.asset(f);

      await seedMedia(id, null);
      await seedMedia(id, 100);
      await attach(f.agent, mediaUrl(id), text("abc"), { filename: "a.txt" });

      const mine = await f.agent.get("/api/transactions/media-usage");
      const theirs = await other.agent.get("/api/transactions/media-usage");
      const anonymous = await newAgent(app).get("/api/transactions/media-usage");

      expect(attachmentUsageSchema.parse(mine.body)).toEqual({
        usedBytes: 103,
        limitBytes: STORAGE_LIMIT_BYTES,
      });
      expect(attachmentUsageSchema.parse(theirs.body)).toEqual({
        usedBytes: 0,
        limitBytes: STORAGE_LIMIT_BYTES,
      });
      expect(anonymous.status).toBe(401);
    });

    it("lets one of two concurrent uploads to different transactions take the last space", async () => {
      const prisma = (await ready).app.get(PrismaService);
      const f = await fixture();
      const first = await kinds.asset(f);
      const second = await kinds.service(f);

      await seedMedia(first, STORAGE_LIMIT_BYTES - 1);

      const put = vi.spyOn(storage, "put");
      const removed = vi.spyOn(storage, "delete");
      const results = await queueBehindUsers(
        prisma,
        [first, second].map((id) => () => attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })),
      );

      expect(results.map(({ status }) => status).sort()).toEqual([201, 422]);
      expect(await prisma.transactionMedia.count()).toBe(2);
      expect(put).toHaveBeenCalledTimes(2);
      expect(removed).toHaveBeenCalledTimes(1);
    });
  });

  describe.each(Object.entries(kinds))("on a %s", (_kind, create) => {
    it("stores five files of mixed formats and refuses a sixth", async () => {
      const f = await fixture();
      const id = await create(f);
      const files = [
        { data: await image("jpeg"), filename: "a.jpg", contentType: "image/jpeg" },
        { data: await image("png"), filename: "b.PNG", contentType: "image/png" },
        { data: await image("webp"), filename: "c.webp", contentType: "image/webp" },
        { data: text("a: 1\nb: [2, 3]\n"), filename: "config.yaml", contentType: "application/x-yaml" },
        { data: text('{"unparsed": true,}'), filename: "log.json", contentType: "application/json" },
      ];

      const results = [];

      for (const file of files) {
        results.push(await attach(f.agent, mediaUrl(id), file.data, file));
      }

      const sixth = await attach(f.agent, mediaUrl(id), text("one more"), { filename: "x.txt" });

      expect(results.map(({ status }) => status)).toEqual([201, 201, 201, 201, 201]);
      expect(sixth.status).toBe(422);
      expect(apiErrorSchema.parse(sixth.body).code).toBe("MEDIA_LIMIT");

      const detail = (await f.agent.get(`/api/transactions/${id}`)).body;

      expect(detail.media.map(({ filename }: { filename: string }) => filename)).toEqual([
        "a.jpg",
        "b.PNG",
        "c.webp",
        "config.yaml",
        "log.json",
      ]);
      expect(detail.media.map(({ mediaType }: { mediaType: string }) => mediaType)).toEqual([
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/yaml; charset=utf-8",
        "application/json; charset=utf-8",
      ]);
      expect(detail.media[3]).toMatchObject({ byteSize: files[3]?.data.length });
    });

    it("keeps the original bytes and previews images but always downloads text", async () => {
      const f = await fixture();
      const id = await create(f);
      const png = await image("png");
      const note = text("héllo wörld ✓\n");
      const pictured = transactionMediaSchema.parse(
        (await attach(f.agent, mediaUrl(id), png, { filename: "shot.png", contentType: "image/png" })).body,
      );
      const noted = transactionMediaSchema.parse(
        (
          await attach(f.agent, mediaUrl(id), note, {
            filename: "relatório.txt",
            contentType: "application/octet-stream",
          })
        ).body,
      );

      const preview = await getBytes(f.agent, pictured.url);
      const forced = await getBytes(f.agent, `${pictured.url}?download=1`);
      const download = await getBytes(f.agent, noted.url);

      expect(preview.body.equals(png)).toBe(true);
      expect(preview.headers["content-type"]).toBe("image/png");
      expect(preview.headers["content-disposition"]).toMatch(/^inline;/);
      expect(preview.headers["x-content-type-options"]).toBe("nosniff");
      expect(forced.headers["content-disposition"]).toMatch(/^attachment; filename="shot.png"/);
      expect(download.body.equals(note)).toBe(true);
      expect(download.headers["content-disposition"]).toMatch(/^attachment;/);
      expect(download.headers["content-disposition"]).toContain("filename*=UTF-8''relat%C3%B3rio.txt");
    });

    it("stores a path-like name as a safe download name", async () => {
      const f = await fixture();
      const id = await create(f);
      const uploaded = transactionMediaSchema.parse(
        (await attach(f.agent, mediaUrl(id), text("x"), { filename: '../../etc/pass"wd<>.txt' })).body,
      );
      const response = await getBytes(f.agent, uploaded.url);

      expect(uploaded.filename).toBe("pass_wd__.txt");
      expect(response.headers["content-disposition"]).not.toContain("..");
      expect(response.headers["content-disposition"]).toContain('filename="pass_wd__.txt"');
    });

    it.each([
      ["an unsupported extension", text("GIF89a"), "x.gif", "unsupported-type"],
      ["no extension", text("data"), "README", "unsupported-type"],
      ["an empty file", Buffer.alloc(0), "empty.txt", "empty"],
      ["a binary file named as text", Buffer.from([0xff, 0xfe, 0x00, 0x80]), "blob.txt", "invalid-content"],
      ["text with a NUL byte", Buffer.from("a\u0000b"), "nul.json", "invalid-content"],
      ["garbage named as an image", text("not an image"), "x.jpg", "invalid-content"],
    ])("rejects %s", async (_name, data, filename, reason) => {
      const f = await fixture();
      const id = await create(f);
      const response = await attach(f.agent, mediaUrl(id), data, { filename });

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({ code: "INVALID_MEDIA", details: { reason } });
      expect(await (await ready).app.get(PrismaService).transactionMedia.count()).toBe(0);
    });

    it("rejects an image whose content does not match its extension", async () => {
      const f = await fixture();
      const id = await create(f);
      const response = await attach(f.agent, mediaUrl(id), await image("jpeg"), { filename: "photo.png" });

      expect(response.body).toMatchObject({ code: "INVALID_MEDIA", details: { reason: "extension-mismatch" } });
    });

    it("accepts exactly 5 MiB and rejects one byte more", async () => {
      const f = await fixture();
      const id = await create(f);
      const exact = await attach(f.agent, mediaUrl(id), Buffer.alloc(FIVE_MIB, "a"), { filename: "max.txt" });
      const over = await attach(f.agent, mediaUrl(id), Buffer.alloc(FIVE_MIB + 1, "a"), { filename: "over.txt" });

      expect(exact.status).toBe(201);
      expect(transactionMediaSchema.parse(exact.body).byteSize).toBe(FIVE_MIB);
      expect(over.status).toBe(422);
      expect(over.body).toMatchObject({ code: "INVALID_MEDIA", details: { reason: "too-large" } });
    });

    it("lets only one of several concurrent uploads take the last slot and cleans up the rest", async () => {
      const { app } = await ready;
      const f = await fixture();
      const id = await create(f);

      for (let n = 0; n < 4; n += 1) {
        expect((await attach(f.agent, mediaUrl(id), text(`seed ${n}`), { filename: `seed${n}.txt` })).status).toBe(201);
      }

      const removed = vi.spyOn(storage, "delete");
      const results = await Promise.all(
        [1, 2, 3].map((n) => attach(f.agent, mediaUrl(id), text(`racer ${n}`), { filename: `racer${n}.txt` })),
      );
      const statuses = results.map(({ status }) => status).sort();
      const rows = await app.get(PrismaService).transactionMedia.findMany({ where: { transactionId: id } });

      expect(statuses).toEqual([201, 422, 422]);
      expect(rows.map(({ position }) => position).sort()).toEqual([0, 1, 2, 3, 4]);
      expect(removed).toHaveBeenCalledTimes(2);
    });

    it("replays a matching upload operation without a second copy", async () => {
      const { app } = await ready;
      const f = await fixture();
      const id = await create(f);
      const operationId = randomUUID();
      const removed = vi.spyOn(storage, "delete");

      const first = await attach(f.agent, mediaUrl(id), text("once"), { filename: "once.txt", operationId });
      const retry = await attach(f.agent, mediaUrl(id), text("once"), { filename: "once.txt", operationId });
      const other = await attach(f.agent, mediaUrl(id), text("twice"), {
        filename: "twice.txt",
        operationId: randomUUID(),
      });

      expect([first.status, retry.status, other.status]).toEqual([201, 201, 201]);
      expect(retry.body).toEqual(first.body);
      expect(await app.get(PrismaService).transactionMedia.count({ where: { transactionId: id } })).toBe(2);
      expect(removed.mock.calls.length).toBeLessThanOrEqual(1);
    });

    it("rejects a malformed upload operation id", async () => {
      const f = await fixture();
      const id = await create(f);
      const response = await attach(f.agent, mediaUrl(id), text("x"), { filename: "x.txt", operationId: "bad id" });

      expect(response.status).toBe(400);
      expect(response.body.details[0].path).toEqual(["operationId"]);
    });

    it("keeps nothing when the object write fails and accepts the retry", async () => {
      const { app } = await ready;
      const f = await fixture();
      const id = await create(f);
      const operationId = randomUUID();

      vi.spyOn(storage, "put").mockRejectedValueOnce(new Error("s3 unavailable"));

      const failed = await attach(f.agent, mediaUrl(id), text("retry me"), { filename: "r.txt", operationId });

      expect(failed.status).toBe(500);
      expect(await app.get(PrismaService).transactionMedia.count()).toBe(0);

      const retried = await attach(f.agent, mediaUrl(id), text("retry me"), { filename: "r.txt", operationId });

      expect(retried.status).toBe(201);
      expect(await app.get(PrismaService).transactionMedia.count()).toBe(1);
    });

    it("removes the stored object when saving its metadata fails", async () => {
      const { app } = await ready;
      const f = await fixture();
      const id = await create(f);
      const put = vi.spyOn(storage, "put");
      const removed = vi.spyOn(storage, "delete");

      vi.spyOn(app.get(TransactionMediaRepository), "create").mockRejectedValueOnce(new Error("db down"));

      const response = await attach(f.agent, mediaUrl(id), text("lost"), { filename: "lost.txt" });

      expect(response.status).toBe(500);
      expect(removed).toHaveBeenCalledWith(testBucket, put.mock.calls[0]?.[1]);
      expect(await app.get(PrismaService).transactionMedia.count()).toBe(0);
    });

    it("answers 404 for a missing object and 500 when the storage is down", async () => {
      const f = await fixture();
      const id = await create(f);
      const { url, id: mediaId } = transactionMediaSchema.parse(
        (await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })).body,
      );

      vi.spyOn(storage, "get").mockRejectedValueOnce(new Error("s3 unavailable"));

      expect((await f.agent.get(url)).status).toBe(500);

      await storage.delete(testBucket as string, (await rowOf(mediaId)).storageKey);

      expect((await f.agent.get(url)).status).toBe(404);
    });

    it("deletes the object then the row, and keeps the row when the object cannot be removed", async () => {
      const f = await fixture();
      const id = await create(f);
      const first = transactionMediaSchema.parse(
        (await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })).body,
      );
      const second = transactionMediaSchema.parse(
        (await attach(f.agent, mediaUrl(id), text("b"), { filename: "b.txt" })).body,
      );
      const firstRow = await rowOf(first.id);
      const secondRow = await rowOf(second.id);

      expect((await f.agent.delete(first.url)).status).toBe(204);
      expect((await f.agent.get(first.url)).status).toBe(404);
      await expect(storage.get(testBucket as string, firstRow.storageKey)).rejects.toMatchObject({ name: "NoSuchKey" });

      vi.spyOn(storage, "delete").mockRejectedValueOnce(new Error("s3 unavailable"));

      expect((await f.agent.delete(second.url)).status).toBe(500);
      expect((await f.agent.get(second.url)).status).toBe(200);
      await expect(storage.get(testBucket as string, secondRow.storageKey)).resolves.toBeTruthy();
    });

    it("hides another user's attachments", async () => {
      const f = await fixture();
      const id = await create(f);
      const uploaded = transactionMediaSchema.parse(
        (await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })).body,
      );
      const stranger = await signUp((await ready).app, "other@mail.com");

      expect((await stranger.get(uploaded.url)).status).toBe(404);
      expect((await attach(stranger, mediaUrl(id), text("b"), { filename: "b.txt" })).status).toBe(404);
      expect((await stranger.delete(uploaded.url)).status).toBe(404);
    });

    it("removes stored attachments when deleting a customer with their transactions", async () => {
      const f = await fixture();
      const customer = (await f.agent.post("/api/customers").send({ name: "Ana" })).body;
      const id = assetTransactionSchema.parse((await postTransaction(f, { customerId: customer.id })).body).id;
      const uploaded = transactionMediaSchema.parse(
        (await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })).body,
      );
      const { storageKey } = await rowOf(uploaded.id);

      const response = await f.agent
        .post(`/api/customers/${customer.id}/delete-with-transactions`)
        .send({ name: "Ana", transactions: 1, games: 1 });

      expect(response.status).toBe(204);
      expect((await f.agent.get(uploaded.url)).status).toBe(404);
      await expect(storage.get(testBucket as string, storageKey)).rejects.toMatchObject({ name: "NoSuchKey" });
    });

    it("removes every stored object with a single and a bulk delete", async () => {
      const f = await fixture();
      const first = await create(f);
      const second = await create(f);
      const keys: string[] = [];

      for (const id of [first, second]) {
        const uploaded = transactionMediaSchema.parse(
          (await attach(f.agent, mediaUrl(id), text("a"), { filename: "a.txt" })).body,
        );

        keys.push((await rowOf(uploaded.id)).storageKey);
      }

      expect((await f.agent.delete(`/api/transactions/${first}`)).status).toBe(204);
      expect((await f.agent.post("/api/transactions/bulk-delete").send({ ids: [second] })).status).toBe(204);

      for (const key of keys) {
        await expect(storage.get(testBucket as string, key)).rejects.toMatchObject({ name: "NoSuchKey" });
      }
    });
  });

  it("deletes many stored files a few at a time and goes on after a failure", async () => {
    const { app } = await ready;
    const keys = Array.from({ length: 120 }, (_, index) => `user/${index}`);
    const deleted: string[] = [];
    let running = 0;
    let mostRunning = 0;

    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(storage, "delete").mockImplementation(async (_bucket, key) => {
      running += 1;
      mostRunning = Math.max(mostRunning, running);
      await Promise.resolve();
      running -= 1;
      deleted.push(key);

      if (key === keys[0]) {
        throw new Error("Storage unavailable");
      }
    });

    await app.get(TransactionMediaService).discard(keys);

    expect(deleted).toEqual(keys);
    expect(mostRunning).toBeLessThan(keys.length);
  });
});
