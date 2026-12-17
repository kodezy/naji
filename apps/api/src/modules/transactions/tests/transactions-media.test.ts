import { randomUUID } from "node:crypto";

import { apiErrorSchema, assetTransactionSchema, transactionMediaSchema } from "@naji/schemas";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { attach, getBytes, testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
  signUp,
  transactionBody,
} from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { StorageService } from "../../../shared/storage/storage.service.js";
import { TransactionMediaRepository } from "../media/media.repository.js";

const testBucket = process.env.S3_BUCKET_TEST;
const FIVE_MIB = 5 * 1024 * 1024;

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

const text = (content: string) => Buffer.from(content, "utf8");

describe("transaction attachments HTTP", () => {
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

  const kinds = {
    asset: async (f: LedgerFixture) => assetTransactionSchema.parse((await postTransaction(f)).body).id,
    service: async (f: LedgerFixture) => (await postService(f)).body.id as string,
  };

  const mediaUrl = (id: string) => `/api/transactions/${id}/media`;

  async function rowOf(id: string) {
    return (await ready).app.get(PrismaService).transactionMedia.findUniqueOrThrow({ where: { id } });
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
      expect(apiErrorSchema.parse(over.body).code).toBe("INVALID_MEDIA");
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

  it("serves old photos at their URLs, counts them, and leaves two slots", async () => {
    const { app } = await ready;
    const f = await fixture();
    const id = await kinds.asset(f);
    const prisma = app.get(PrismaService);
    const { userId } = await prisma.transaction.findUniqueOrThrow({ where: { id } });
    const jpeg = await image("jpeg");
    const legacy = [];

    for (let position = 0; position < 3; position += 1) {
      const photoId = randomUUID();
      const storageKey = `${userId}/${id}/${photoId}.jpg`;

      await storage.put(testBucket as string, storageKey, jpeg, "image/jpeg");
      await prisma.transactionMedia.create({ data: { id: photoId, userId, transactionId: id, position, storageKey } });
      legacy.push(`/api/transactions/${id}/media/${photoId}`);
    }

    const detail = assetTransactionSchema.parse((await f.agent.get(`/api/transactions/${id}`)).body);
    const preview = await getBytes(f.agent, legacy[0] as string);
    const forced = await getBytes(f.agent, `${legacy[1]}?download=1`);

    expect(detail.media.map(({ url }) => url)).toEqual(legacy);
    expect(detail.media[0]).toMatchObject({ filename: null, mediaType: null, byteSize: null });
    expect(preview.body.equals(jpeg)).toBe(true);
    expect(preview.headers["content-type"]).toBe("image/jpeg");
    expect(preview.headers["content-disposition"]).toMatch(/^inline;/);
    expect(forced.headers["content-disposition"]).toContain('filename="photo-2.jpg"');

    expect((await attach(f.agent, mediaUrl(id), text("four"), { filename: "four.txt" })).status).toBe(201);
    expect((await attach(f.agent, mediaUrl(id), text("five"), { filename: "five.txt" })).status).toBe(201);
    expect((await attach(f.agent, mediaUrl(id), text("six"), { filename: "six.txt" })).status).toBe(422);
    expect((await f.agent.get(legacy[2] as string)).status).toBe(200);
  });

  it("reads a response stored before the attachment metadata as a transaction with plain media", async () => {
    const { app } = await ready;
    const f = await fixture();
    const key = randomUUID();
    const body = transactionBody(f);
    const first = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(body);
    const stored = { ...first.body, media: [{ id: "m1", url: "/api/transactions/x/media/m1" }] };

    await app.get(PrismaService).idempotencyKey.updateMany({ where: { key }, data: { response: stored } });

    const replay = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(body);

    expect(replay.status).toBe(201);
    expect(replay.body.media).toEqual([
      { id: "m1", url: "/api/transactions/x/media/m1", filename: null, mediaType: null, byteSize: null },
    ]);
  });
});
