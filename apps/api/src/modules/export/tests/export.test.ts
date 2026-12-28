import { randomUUID } from "node:crypto";
import { request as httpRequest } from "node:http";
import { Readable } from "node:stream";

import { exportCookieName } from "@naji/schemas";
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
import { unzip } from "../../../../test/support/zip.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { StorageService } from "../../../shared/storage/storage.service.js";
import { ExportService } from "../export.service.js";

const BUCKET = process.env.S3_BUCKET_TEST ?? "";

describe("data export", () => {
  const ready = testApp((config) => {
    config.export.stallTimeoutMs = 500;
  });
  let app: INestApplication;
  let exports: ExportService;
  let fixture: LedgerFixture;

  beforeAll(async () => {
    ({ app } = await ready);
    exports = app.get(ExportService);
    await app.get(StorageService).ensureBucket(BUCKET);
  });

  beforeEach(async () => {
    await resetDatabase(app.get(PrismaService));
    fixture = await createLedgerFixture(app);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  function download(agent: TestAgent = fixture.agent, ticket = randomUUID()) {
    return getBytes(agent, `/api/export?locale=pt-BR&ticket=${ticket}`);
  }

  function outcomeOf(response: { get(name: "Set-Cookie"): string[] | undefined }, ticket: string) {
    const prefix = `${exportCookieName(ticket)}=`;

    return response
      .get("Set-Cookie")
      ?.find((cookie) => cookie.startsWith(prefix))
      ?.slice(prefix.length)
      .split(";")[0];
  }

  function holdBuilds() {
    const { promise, resolve } = Promise.withResolvers<void>();
    const build = exports.build.bind(exports);

    const spy = vi.spyOn(exports, "build").mockImplementation(async (...args) => {
      await promise;

      return build(...args);
    });

    return { spy, release: resolve };
  }

  it("downloads the records and attachments of this moment", async () => {
    const { body } = await postTransaction(fixture);
    const ticket = randomUUID();

    await attach(fixture.agent, `/api/transactions/${body.id}/media`, Buffer.from("nota"), { filename: "nota.txt" });

    const response = await download(fixture.agent, ticket);

    expect(response.status).toBe(200);
    expect(outcomeOf(response, ticket)).toBe("started");
    expect(response.headers).toMatchObject({
      "content-type": "application/zip",
      "content-disposition": expect.stringMatching(/naji-\d{4}-\d{2}-\d{2}\.zip/),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
    expect([...(await unzip(response.body)).keys()]).toEqual(["naji.xlsx", "anexos/1/1-nota.txt"]);
  });

  it("refuses a second download while one is running, without blocking other users", async () => {
    const other = await signUp(app, "other@mail.com");
    const { spy, release } = holdBuilds();
    const first = download().then((response) => response);

    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(1));

    const ticket = randomUUID();
    const second = await download(fixture.agent, ticket);
    const others = download(other).then((response) => response);

    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    release();

    expect(second.status).toBe(204);
    expect(outcomeOf(second, ticket)).toBe("busy");
    expect((await first).status).toBe(200);
    expect((await others).status).toBe(200);
    expect((await download()).status).toBe(200);
  });

  it("says the file could not be prepared and allows another try", async () => {
    vi.spyOn(exports, "build").mockRejectedValueOnce(new Error("database is down"));

    const ticket = randomUUID();
    const response = await download(fixture.agent, ticket);

    expect(response.status).toBe(204);
    expect(outcomeOf(response, ticket)).toBe("failed");
    expect((await download()).status).toBe(200);
  });

  async function openDownload() {
    const origin = await listen(app);
    const signIn = await newAgent(app)
      .post("/api/auth/sign-in/email")
      .send({ email: "player@mail.com", password: "correct-horse-battery" });
    const cookie = (signIn.get("Set-Cookie") ?? []).map((value) => value.split(";")[0]).join("; ");
    const request = httpRequest(`${origin}/api/export?locale=pt-BR&ticket=${randomUUID()}`, { headers: { cookie } });

    request.on("error", () => {});
    request.end();

    return request;
  }

  it("frees the user when the browser gives up before the file starts", async () => {
    const { spy, release } = holdBuilds();
    const abandoned = await openDownload();

    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    abandoned.destroy();
    release();

    await vi.waitFor(async () => expect((await download()).status).toBe(200));
  });

  it("frees the user when the connection stalls in the middle of the file", async () => {
    const endless = new Readable({
      read() {
        this.push(Buffer.alloc(64 * 1024));
      },
    });

    vi.spyOn(exports, "build").mockResolvedValueOnce(endless);

    const stalled = await openDownload();

    await new Promise((resolve) => stalled.once("response", resolve));
    expect((await download()).status).toBe(204);

    await vi.waitFor(async () => expect((await download()).status).toBe(200), { timeout: 4_000 });
    expect(endless.destroyed).toBe(true);
    stalled.destroy();
  });

  it("requires a session, a supported language, and a ticket", async () => {
    expect((await download(newAgent(app))).status).toBe(401);
    expect((await fixture.agent.get(`/api/export?locale=fr-FR&ticket=${randomUUID()}`)).status).toBe(400);
    expect((await fixture.agent.get("/api/export?locale=pt-BR&ticket=a;b")).status).toBe(400);
  });
});
