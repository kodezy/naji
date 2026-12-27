import { type ExportDto, exportSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { attach, getBytes, newAgent, type TestAgent, testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postTransaction,
  signUp,
} from "../../../../test/support/ledger-fixture.js";
import { listen } from "../../../../test/support/mcp-client.js";
import { messages, openStream, pause } from "../../../../test/support/sse.js";
import { unzip } from "../../../../test/support/zip.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { StorageService } from "../../../shared/storage/storage.service.js";
import { ExportQueue } from "../export.queue.js";
import { ExportService } from "../export.service.js";

const BUCKET = process.env.S3_BUCKET_TEST ?? "";
const WEEK_MS = 7 * 24 * 60 * 60_000;

describe("data export", () => {
  const ready = testApp((config) => {
    config.export.retryDelayMs = 20;
  });
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: StorageService;
  let exports: ExportService;
  let queue: ExportQueue;
  let fixture: LedgerFixture;

  beforeAll(async () => {
    ({ app } = await ready);
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    exports = app.get(ExportService);
    queue = app.get(ExportQueue);
    await storage.ensureBucket(BUCKET);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    fixture = await createLedgerFixture(app);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  const request = (agent: TestAgent = fixture.agent) => agent.post("/api/export").send({ locale: "pt-BR" });

  async function requested(): Promise<ExportDto> {
    const response = await request();

    expect(response.status).toBe(202);

    return exportSchema.parse(response.body);
  }

  async function current(agent: TestAgent = fixture.agent): Promise<ExportDto | null> {
    return exportSchema.nullable().parse((await agent.get("/api/export")).body);
  }

  async function settled(status: "READY" | "FAILED"): Promise<ExportDto> {
    return vi.waitFor(
      async () => {
        const found = await current();

        expect(found?.status).toBe(status);

        return found as ExportDto;
      },
      { timeout: 10_000 },
    );
  }

  async function keyOf(id: string): Promise<string> {
    const { userId } = await prisma.export.findFirstOrThrow();

    return `exports/${userId}/${id}.zip`;
  }

  async function isStored(key: string): Promise<boolean> {
    return storage.get(BUCKET, key).then(
      () => true,
      () => false,
    );
  }

  function holdUploads() {
    const { promise, resolve } = Promise.withResolvers<void>();
    const putStream = storage.putStream.bind(storage);

    const spy = vi.spyOn(storage, "putStream").mockImplementation(async (...args) => {
      await promise;

      return putStream(...args);
    });

    return { spy, release: resolve };
  }

  it("goes from request to a downloadable file with the records and attachments", async () => {
    const { body } = await postTransaction(fixture);

    await attach(fixture.agent, `/api/transactions/${body.id}/media`, Buffer.from("nota"), { filename: "nota.txt" });
    expect(await current()).toBeNull();

    const pending = await requested();
    const finished = await settled("READY");
    const response = await getBytes(fixture.agent, "/api/export/file");

    expect(pending).toMatchObject({ status: "PENDING", expiresAt: null, byteSize: null });
    expect(finished).toMatchObject({ id: pending.id, byteSize: response.body.length, missingAttachments: 0 });
    expect(Date.parse(finished.expiresAt ?? "") - Date.now()).toBeGreaterThan(WEEK_MS - 60_000);
    expect(Date.parse(finished.expiresAt ?? "") - Date.now()).toBeLessThanOrEqual(WEEK_MS);
    expect(response.headers).toMatchObject({
      "content-type": "application/zip",
      "content-length": String(response.body.length),
      "content-disposition": expect.stringContaining(`naji-${pending.requestedAt.slice(0, 10)}.zip`),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
    expect([...(await unzip(response.body)).keys()]).toEqual(["naji.xlsx", "anexos/1/1-nota.txt"]);
  });

  it("returns the export in progress to repeated and simultaneous requests", async () => {
    const { spy, release } = holdUploads();
    const responses = await Promise.all([request(), request(), request()]);
    const again = await requested();

    release();
    await settled("READY");

    expect(new Set(responses.map(({ body }) => body.id))).toEqual(new Set([again.id]));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("replaces a ready export and deletes its file", async () => {
    const first = await requested();

    await settled("READY");

    const firstKey = await keyOf(first.id);
    const { release } = holdUploads();
    const second = await requested();

    expect(second.id).not.toBe(first.id);
    expect((await fixture.agent.get("/api/export/file")).status).toBe(404);
    expect(await isStored(firstKey)).toBe(false);

    release();
    await settled("READY");

    expect(await isStored(await keyOf(second.id))).toBe(true);
  });

  it("starts one replacement when a ready export is requested twice at once", async () => {
    await requested();
    await settled("READY");

    const { release } = holdUploads();
    const [one, two] = await Promise.all([request(), request()]);

    release();
    await settled("READY");

    expect(one.body.id).toBe(two.body.id);
  });

  it("fails after three attempts, and a new request works", async () => {
    const upload = vi.spyOn(storage, "putStream").mockRejectedValue(new Error("storage is down"));

    await requested();
    await settled("FAILED");

    expect(upload).toHaveBeenCalledTimes(3);
    expect((await fixture.agent.get("/api/export/file")).status).toBe(404);

    upload.mockRestore();
    await requested();
    await settled("READY");
  });

  it("recovers a pending export whose job was lost", async () => {
    vi.spyOn(queue, "enqueue").mockRejectedValueOnce(new Error("Redis is down"));

    await requested();
    expect((await current())?.status).toBe("PENDING");

    await queue.sweep();
    await settled("READY");
  });

  it("removes the row and the file of an expired export", async () => {
    const { id } = await requested();

    await settled("READY");

    const key = await keyOf(id);

    await prisma.export.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });

    expect(await current()).toBeNull();
    expect((await fixture.agent.get("/api/export/file")).status).toBe(404);

    await exports.expire();

    expect(await prisma.export.count()).toBe(0);
    expect(await isStored(key)).toBe(false);
  });

  it("starts an export when the sweep removes the expired one during the request", async () => {
    const { id } = await requested();

    await settled("READY");
    await prisma.export.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });

    const { replacement } = await prisma.$transaction(async (sweep) => {
      await sweep.$queryRaw`SELECT "id" FROM "export" WHERE "id" = ${id} FOR UPDATE`;

      const replacement = requested();

      await vi.waitFor(async () => {
        const waiting = await prisma.$queryRaw<unknown[]>`
          SELECT 1 FROM pg_stat_activity
          WHERE "datname" = current_database() AND "wait_event_type" = 'Lock' AND "query" LIKE '%export%'
        `;

        expect(waiting).toHaveLength(1);
      });
      await sweep.export.delete({ where: { id } });

      return { replacement };
    });
    const next = await replacement;

    expect(next.id).not.toBe(id);
    expect((await settled("READY")).id).toBe(next.id);
  });

  it("leaves a new export alone when the sweep saw the expired one it replaced", async () => {
    const { id } = await requested();

    await settled("READY");
    await prisma.export.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });

    const remove = vi.spyOn(storage, "delete");
    const { release } = holdUploads();
    const findExpired = prisma.export.findMany.bind(prisma.export);
    let next: ExportDto | undefined;

    vi.spyOn(prisma.export, "findMany").mockImplementationOnce(((args: Parameters<typeof findExpired>[0]) =>
      findExpired(args).then(async (rows) => {
        next = await requested();

        return rows;
      })) as never);

    await exports.expire();
    release();

    const finished = await settled("READY");

    expect(finished.id).toBe(next?.id);
    expect(await isStored(await keyOf(finished.id))).toBe(true);
    expect(remove.mock.calls.map(([, key]) => key)).not.toContain(await keyOf(finished.id));
  });

  it("discards the late file of a replaced export and keeps the new one", async () => {
    vi.spyOn(queue, "enqueue").mockResolvedValue();

    const old = await requested();
    const { spy, release } = holdUploads();
    const lateRun = exports.run(old.id);

    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    await exports.fail(old.id);

    const next = await requested();

    release();
    await exports.run(next.id);
    await lateRun;

    expect((await current())?.id).toBe(next.id);
    expect((await current())?.status).toBe("READY");
    expect(await isStored(await keyOf(old.id))).toBe(false);
    expect(await isStored(await keyOf(next.id))).toBe(true);
  });

  it("ends in one valid file when the same job runs twice", async () => {
    vi.spyOn(queue, "enqueue").mockResolvedValue();

    const { id } = await requested();

    await Promise.all([exports.run(id), exports.run(id)]);
    await exports.run(id);

    const response = await getBytes(fixture.agent, "/api/export/file");

    expect((await current())?.status).toBe("READY");
    expect([...(await unzip(response.body)).keys()]).toEqual(["naji.xlsx"]);
  });

  it("keeps each user's export private", async () => {
    const other = await signUp(app, "other@mail.com");

    await requested();
    await settled("READY");

    expect(await current(other)).toBeNull();
    expect((await other.get("/api/export/file")).status).toBe(404);
  });

  it("requires a session and a supported language", async () => {
    const anonymous = newAgent(app);
    const statuses = [
      (await anonymous.get("/api/export")).status,
      (await request(anonymous)).status,
      (await anonymous.get("/api/export/file")).status,
    ];

    expect(statuses).toEqual([401, 401, 401]);
    expect((await fixture.agent.post("/api/export").send({ locale: "fr-FR" })).status).toBe(400);
  });

  it("sends a change to open tabs when the file is ready", async () => {
    const { release } = holdUploads();
    const origin = await listen(app);
    const signIn = await newAgent(app)
      .post("/api/auth/sign-in/email")
      .send({ email: "player@mail.com", password: "correct-horse-battery" });
    const cookie = (signIn.get("Set-Cookie") ?? []).map((value) => value.split(";")[0]).join("; ");
    const stream = await openStream(`${origin}/api/realtime`, cookie);

    await pause(150);
    await requested();
    await vi.waitFor(() => expect(messages(stream)).toHaveLength(1));
    release();
    await vi.waitFor(() => expect(messages(stream)).toHaveLength(2), { timeout: 5_000 });
    stream.close();
  });
});
