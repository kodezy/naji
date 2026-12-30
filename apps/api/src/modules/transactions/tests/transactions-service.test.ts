import { randomUUID } from "node:crypto";

import { apiErrorSchema, assetTransactionSchema, serviceTransactionSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  postService,
  postTransaction,
  serviceBody,
} from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("service transactions", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function setup() {
    const { app } = await ready;

    return { app, prisma: app.get(PrismaService), f: await createLedgerFixture(app) };
  }

  function parseService(body: unknown) {
    return serviceTransactionSchema.parse(body);
  }

  it("creates a fixed-price service in progress without recognizing an amount", async () => {
    const { f } = await setup();
    const response = await postService(f, {
      accountId: f.accountId,
      serverId: f.serverId,
      description: " Fight Caves run ",
    });

    expect(response.status).toBe(201);
    expect(parseService(response.body)).toMatchObject({
      recordKind: "SERVICE",
      name: "Night run",
      serviceCategory: { id: f.levelId, name: "Level" },
      status: "IN_PROGRESS",
      pricing: "FIXED",
      price: "120.00",
      billableMinutes: null,
      startedAt: "2026-11-30T09:00",
      completedAt: null,
      occurredOn: "2026-11-30T09:00",
      calculatedTotal: "120.00",
      total: null,
      profit: null,
      description: "Fight Caves run",
      account: { id: f.accountId, name: "Main" },
      server: { id: f.serverId, name: "World 301" },
      customer: null,
      media: [],
    });
  });

  it("registers a new service with its category and reuses it on the next record", async () => {
    const { f } = await setup();
    const { serviceId: _known, ...unregistered } = serviceBody(f);
    const created = await f.agent
      .post("/api/transactions")
      .set("Idempotency-Key", randomUUID())
      .send({ ...unregistered, newService: { name: "  Quest Cape ", serviceCategoryId: f.questId } });
    const service = parseService(created.body);
    const reused = parseService((await postService(f, { serviceId: service.serviceId })).body);
    const services = (await f.agent.get(`/api/services?gameId=${f.gameId}`)).body;

    expect(created.status).toBe(201);
    expect(service).toMatchObject({ name: "Quest Cape", serviceCategory: { name: "Quest" } });
    expect(reused).toMatchObject({ serviceId: service.serviceId, name: "Quest Cape" });
    expect(services.filter(({ name }: { name: string }) => name === "Quest Cape")).toHaveLength(1);
  });

  it("refuses a new service whose category does not exist and stores nothing", async () => {
    const { prisma, f } = await setup();
    const { serviceId: _known, ...unregistered } = serviceBody(f);
    const response = await f.agent
      .post("/api/transactions")
      .set("Idempotency-Key", randomUUID())
      .send({
        ...unregistered,
        newService: { name: "Quest Cape", serviceCategoryId: randomUUID() },
        newCustomer: { name: "Ana" },
      });

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ code: "INVALID_REFERENCE", details: { field: "serviceCategoryId" } });
    expect(await prisma.service.count({ where: { name: "Quest Cape" } })).toBe(0);
    expect(await prisma.customer.count()).toBe(0);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it("refuses a duplicate new service name in any case at the service field", async () => {
    const { f } = await setup();
    const { serviceId: _known, ...unregistered } = serviceBody(f);
    const response = await f.agent
      .post("/api/transactions")
      .set("Idempotency-Key", randomUUID())
      .send({ ...unregistered, newService: { name: "night RUN", serviceCategoryId: f.levelId } });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: "DUPLICATE_NAME", details: { field: "serviceId" } });
  });

  it("follows a rename and a category change of the service on its records", async () => {
    const { f } = await setup();
    const created = parseService((await postService(f)).body);

    await f.agent.patch(`/api/services/${f.nightRunId}`).send({ name: "Dawn run", serviceCategoryId: f.questId });

    const found = parseService((await f.agent.get(`/api/transactions/${created.id}`)).body);

    expect(found).toMatchObject({ name: "Dawn run", serviceCategoryId: f.questId, serviceCategory: { name: "Quest" } });
  });

  it("moves a record to another service on edit", async () => {
    const { f } = await setup();
    const created = parseService((await postService(f)).body);
    const moved = await f.agent
      .patch(`/api/transactions/${created.id}`)
      .send(serviceBody(f, { serviceId: f.barrowsGlovesId }));

    expect(parseService(moved.body)).toMatchObject({ serviceId: f.barrowsGlovesId, name: "Barrows Gloves" });
  });

  it("requires exactly one of serviceId or newService", async () => {
    const { f } = await setup();
    const { serviceId: _known, ...unregistered } = serviceBody(f);
    const post = (body: object) => f.agent.post("/api/transactions").set("Idempotency-Key", randomUUID()).send(body);

    expect((await post(unregistered)).status).toBe(400);
    expect(
      (
        await post({
          ...serviceBody(f),
          newService: { name: "Quest Cape", serviceCategoryId: f.questId },
        })
      ).status,
    ).toBe(400);
    expect((await postService(f, { name: "Night run" })).status).toBe(400);
  });

  it("accepts an hourly service in progress without hours and has no estimate yet", async () => {
    const { f } = await setup();
    const response = await postService(f, { pricing: "HOURLY", price: "80.00" });

    expect(response.status).toBe(201);
    expect(parseService(response.body)).toMatchObject({
      pricing: "HOURLY",
      billableMinutes: null,
      calculatedTotal: null,
      total: null,
    });
  });

  it("refuses an hourly service without hours when it is created already completed", async () => {
    const { f } = await setup();
    const response = await postService(f, {
      pricing: "HOURLY",
      price: "80.00",
      status: "COMPLETED",
      completedAt: "2026-11-30T10:00",
    });

    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(response.body).details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: ["billableMinutes"] })]),
    );
  });

  it("recognizes the full total as profit on completion and dates the entry by its completion", async () => {
    const { f } = await setup();
    const response = await postService(f, {
      status: "COMPLETED",
      pricing: "HOURLY",
      price: "80.00",
      billableMinutes: 90,
      completedAt: "2026-12-01T00:30",
    });

    expect(parseService(response.body)).toMatchObject({
      status: "COMPLETED",
      calculatedTotal: "120.00",
      total: "120.00",
      profit: "120.00",
      startedAt: "2026-11-30T09:00",
      completedAt: "2026-12-01T00:30",
      occurredOn: "2026-12-01T00:30",
    });
  });

  it.each([
    ["a tie rounds down to the even cent", "1.50", 1, "0.02"],
    ["a tie rounds up to the even cent", "0.90", 1, "0.02"],
    ["a third of a cent rounds down", "100.00", 1, "1.67"],
    ["one minute at the smallest rate", "0.60", 1, "0.01"],
    ["a day at a round rate", "60.00", 1440, "1440.00"],
  ])("rounds an hourly total once, half-even: %s", async (_name, price, billableMinutes, total) => {
    const { f } = await setup();
    const response = await postService(f, {
      status: "COMPLETED",
      pricing: "HOURLY",
      price,
      billableMinutes,
      completedAt: "2026-11-30T12:00",
    });

    expect(response.status).toBe(201);
    expect(parseService(response.body).total).toBe(total);
  });

  it("refuses a completed total that rounds to zero", async () => {
    const { f } = await setup();
    const response = await postService(f, {
      status: "COMPLETED",
      pricing: "HOURLY",
      price: "0.10",
      billableMinutes: 1,
      completedAt: "2026-11-30T12:00",
    });

    expect(response.status).toBe(400);
    expect(response.body.details[0].path).toEqual(["billableMinutes"]);
  });

  it("keeps a zero-rounding estimate while the work is unfinished", async () => {
    const { f } = await setup();
    const response = await postService(f, { pricing: "HOURLY", price: "0.10", billableMinutes: 1 });

    expect(parseService(response.body)).toMatchObject({ calculatedTotal: "0.00", total: null });
  });

  it("accepts the largest amount and refuses a total beyond the storage range", async () => {
    const { f } = await setup();
    const largest = await postService(f, { price: "999999999999.99" });
    const overflow = await postService(f, { pricing: "HOURLY", price: "999999999999.99", billableMinutes: 61 });

    expect(parseService(largest.body).price).toBe("999999999999.99");
    expect(overflow.status).toBe(400);
    expect(overflow.body.details[0].path).toEqual(["billableMinutes"]);
  });

  it("accepts a completion at the same minute as the start and refuses one a minute earlier", async () => {
    const { f } = await setup();
    const same = await postService(f, { status: "COMPLETED", completedAt: "2026-11-30T09:00" });
    const earlier = await postService(f, { status: "COMPLETED", completedAt: "2026-11-30T08:59" });

    expect(same.status).toBe(201);
    expect(earlier.status).toBe(400);
  });

  it("creates an inline customer with the service and links an existing one", async () => {
    const { f } = await setup();
    const created = parseService((await postService(f, { newCustomer: { name: "Ana" } })).body);
    const linked = parseService((await postService(f, { customerId: created.customerId })).body);

    expect(created.customer).toMatchObject({ name: "Ana" });
    expect(linked.customerId).toBe(created.customerId);
  });

  it.each([
    ["status", { status: "COMPLETED", completedAt: "2026-12-01T09:00" }],
    ["price", { price: "250.00", description: "Updated" }],
    ["start", { startedAt: "2026-11-29T20:00" }],
  ])("edits a service: %s", async (_name, changes) => {
    const { f } = await setup();
    const created = parseService((await postService(f)).body);
    const response = await f.agent.patch(`/api/transactions/${created.id}`).send(serviceBody(f, changes));

    expect(response.status).toBe(200);
    expect(parseService(response.body)).toMatchObject({ id: created.id, ...changes });
  });

  it("moves a service through every status in both directions and clears the recognized amount", async () => {
    const { f } = await setup();
    const created = parseService((await postService(f)).body);
    const edit = async (changes: Record<string, unknown>) =>
      parseService((await f.agent.patch(`/api/transactions/${created.id}`).send(serviceBody(f, changes))).body);

    const completed = await edit({ status: "COMPLETED", completedAt: "2026-12-02T10:00" });
    const reopened = await edit({ status: "IN_PROGRESS" });
    const canceled = await edit({ status: "CANCELED" });
    const completedAgain = await edit({ status: "COMPLETED", completedAt: "2026-12-03T10:00" });

    expect(completed).toMatchObject({ total: "120.00", profit: "120.00", occurredOn: "2026-12-02T10:00" });
    expect(reopened).toMatchObject({ total: null, profit: null, completedAt: null, occurredOn: "2026-11-30T09:00" });
    expect(canceled).toMatchObject({ status: "CANCELED", total: null, completedAt: null, price: "120.00" });
    expect(completedAgain).toMatchObject({ total: "120.00", occurredOn: "2026-12-03T10:00" });
  });

  it("replays a repeated create once and refuses the key with a different body or kind", async () => {
    const { f, prisma } = await setup();
    const key = randomUUID();
    const send = (body: object) => f.agent.post("/api/transactions").set("Idempotency-Key", key).send(body);

    const first = await send(serviceBody(f));
    const replay = await send(serviceBody(f));
    const changed = await send(serviceBody(f, { price: "121.00" }));
    const asAsset = await send({
      gameId: f.gameId,
      assetId: f.swordId,
      type: "BUY",
      quantity: 1,
      total: "1.00",
      occurredOn: "2026-11-01T00:00",
    });

    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(first.body);
    expect(changed.status).toBe(422);
    expect(apiErrorSchema.parse(changed.body).code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(apiErrorSchema.parse(asAsset.body).code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(await prisma.transaction.count()).toBe(1);
  });

  it("rejects asset-only fields on a service and service fields on an asset", async () => {
    const { f } = await setup();
    const service = await postService(f, { quantity: 1 });
    const asset = await postTransaction(f, { serviceCategoryId: f.levelId });

    expect(service.status).toBe(400);
    expect(asset.status).toBe(400);
  });

  it("keeps the record kind fixed on edit in both directions", async () => {
    const { f } = await setup();
    const service = parseService((await postService(f)).body);
    const asset = assetTransactionSchema.parse((await postTransaction(f)).body);
    const toAsset = await f.agent.patch(`/api/transactions/${service.id}`).send({
      gameId: f.gameId,
      assetId: f.swordId,
      type: "BUY",
      quantity: 1,
      total: "1.00",
      occurredOn: "2026-11-01T00:00",
    });
    const toService = await f.agent.patch(`/api/transactions/${asset.id}`).send(serviceBody(f));

    expect(toAsset.status).toBe(422);
    expect(toService.status).toBe(422);
    expect(apiErrorSchema.parse(toService.body).code).toBe("RECORD_KIND_MISMATCH");
  });

  describe("references", () => {
    it("answers 404 for another user's records and refuses an owned record from another game", async () => {
      const { app, prisma, f } = await setup();
      const other = await createLedgerFixture(app, "other@mail.com");
      const second = await prisma.game.create({
        data: {
          userId: (await prisma.user.findFirstOrThrow({ where: { email: "player@mail.com" } })).id,
          name: "RuneLand",
        },
      });
      const userId = second.userId;
      const [foreignService, foreignAccount, foreignServer] = [
        { serviceId: other.nightRunId },
        { accountId: other.accountId },
        { serverId: other.serverId },
      ];
      const otherGameCategory = await prisma.serviceCategory.create({
        data: { userId, gameId: second.id, name: "Raid" },
      });
      const otherGameService = await prisma.service.create({
        data: { userId, gameId: second.id, serviceCategoryId: otherGameCategory.id, name: "Boss" },
      });

      for (const reference of [foreignService, foreignAccount, foreignServer, { customerId: randomUUID() }]) {
        expect((await postService(f, reference)).status).toBe(404);
      }

      const wrongService = await postService(f, { serviceId: otherGameService.id });
      const { serviceId: _known, ...unregistered } = serviceBody(f);
      const wrongCategory = await f.agent
        .post("/api/transactions")
        .set("Idempotency-Key", randomUUID())
        .send({ ...unregistered, newService: { name: "Quest Cape", serviceCategoryId: otherGameCategory.id } });
      const wrongGame = await postService(other, { gameId: f.gameId, serviceId: other.nightRunId });

      expect(wrongService.status).toBe(422);
      expect(wrongService.body).toMatchObject({ code: "INVALID_REFERENCE", details: { field: "serviceId" } });
      expect(wrongCategory.status).toBe(422);
      expect(wrongCategory.body).toMatchObject({ code: "INVALID_REFERENCE", details: { field: "serviceCategoryId" } });
      expect(wrongGame.status).toBe(404);
    });

    it("refuses an account or server of another game at its own field", async () => {
      const { prisma, f } = await setup();
      const { id: userId } = await prisma.user.findFirstOrThrow();
      const game = await prisma.game.create({ data: { userId, name: "RuneLand" } });
      const account = await prisma.account.create({ data: { userId, gameId: game.id, name: "Elsewhere" } });
      const server = await prisma.server.create({ data: { userId, gameId: game.id, name: "Elsewhere" } });

      const byAccount = await postService(f, { accountId: account.id });
      const byServer = await postService(f, { serverId: server.id });

      expect(byAccount.body).toMatchObject({ code: "INVALID_REFERENCE", details: { field: "accountId" } });
      expect(byServer.body).toMatchObject({ code: "INVALID_REFERENCE", details: { field: "serverId" } });
    });

    it("validates game, account, server and customer references the same way for assets and services", async () => {
      const { app, prisma, f } = await setup();
      const other = await createLedgerFixture(app, "other@mail.com");
      const { id: userId } = await prisma.user.findFirstOrThrow({ where: { email: "player@mail.com" } });
      const game = await prisma.game.create({ data: { userId, name: "RuneLand" } });
      const account = await prisma.account.create({ data: { userId, gameId: game.id, name: "Elsewhere" } });
      const server = await prisma.server.create({ data: { userId, gameId: game.id, name: "Elsewhere" } });
      const cases = [
        { overrides: { gameId: other.gameId }, status: 404 },
        { overrides: { gameId: randomUUID() }, status: 404 },
        { overrides: { accountId: other.accountId }, status: 404 },
        { overrides: { serverId: other.serverId }, status: 404 },
        { overrides: { customerId: randomUUID() }, status: 404 },
        { overrides: { accountId: account.id }, status: 422, field: "accountId" },
        { overrides: { serverId: server.id }, status: 422, field: "serverId" },
      ];

      for (const { overrides, status, field } of cases) {
        const asset = await postTransaction(f, overrides);
        const service = await postService(f, overrides);

        expect([asset.status, service.status], JSON.stringify(overrides)).toEqual([status, status]);
        expect(asset.body.code).toBe(service.body.code);
        expect(asset.body.details).toEqual(service.body.details);

        if (field) {
          expect(service.body).toMatchObject({ code: "INVALID_REFERENCE", details: { field } });
        }
      }
    });

    it("answers 404 to another user's service on read, edit, delete and bulk delete", async () => {
      const { app, f } = await setup();
      const other = await createLedgerFixture(app, "other@mail.com");
      const service = parseService((await postService(f)).body);

      expect((await other.agent.get(`/api/transactions/${service.id}`)).status).toBe(404);
      expect((await other.agent.patch(`/api/transactions/${service.id}`).send(serviceBody(other))).status).toBe(404);
      expect((await other.agent.delete(`/api/transactions/${service.id}`)).status).toBe(404);
      expect((await other.agent.post("/api/transactions/bulk-delete").send({ ids: [service.id] })).status).toBe(404);
    });
  });

  describe("deleting", () => {
    it("deletes a service with its details and removes it from the list", async () => {
      const { prisma, f } = await setup();
      const service = parseService((await postService(f)).body);

      expect((await f.agent.delete(`/api/transactions/${service.id}`)).status).toBe(204);
      expect(await prisma.serviceDetail.count()).toBe(0);
      expect((await f.agent.get(`/api/transactions/${service.id}`)).status).toBe(404);
    });

    it("deletes a mixed selection together and rebuilds the asset stock", async () => {
      const { f } = await setup();
      const buy = assetTransactionSchema.parse((await postTransaction(f, { quantity: 2, total: "200.00" })).body);
      const sale = assetTransactionSchema.parse(
        (await postTransaction(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-02T00:00" })).body,
      );
      const service = parseService((await postService(f)).body);

      const response = await f.agent.post("/api/transactions/bulk-delete").send({ ids: [sale.id, service.id] });
      const remaining = await f.agent.get("/api/transactions");

      expect(response.status).toBe(204);
      expect(remaining.body.items.map(({ id }: { id: string }) => id)).toEqual([buy.id]);
    });

    it("rolls the whole mixed selection back when one id is unknown", async () => {
      const { f } = await setup();
      const sale = assetTransactionSchema.parse((await postTransaction(f)).body);
      const service = parseService((await postService(f)).body);

      const response = await f.agent
        .post("/api/transactions/bulk-delete")
        .send({ ids: [service.id, sale.id, randomUUID()] });

      expect(response.status).toBe(404);
      expect((await f.agent.get("/api/transactions")).body.total).toBe(2);
    });
  });

  describe("inventory", () => {
    it("leaves stock, cost and asset profit untouched by every service action", async () => {
      const { f } = await setup();
      const stock = async () =>
        (
          await f.agent.get(
            `/api/inventory/balance?assetId=${f.swordId}&accountId=${f.accountId}&serverId=${f.serverId}`,
          )
        ).body;

      await postTransaction(f, { quantity: 3, total: "300.00" });
      await postTransaction(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-02T00:00" });

      const before = await stock();
      const service = parseService(
        (await postService(f, { accountId: f.accountId, serverId: f.serverId, startedAt: "2026-10-31T00:00" })).body,
      );

      await f.agent
        .patch(`/api/transactions/${service.id}`)
        .send(serviceBody(f, { status: "COMPLETED", completedAt: "2026-11-01T12:00" }));
      await f.agent.delete(`/api/transactions/${service.id}`);

      const sale = (await f.agent.get("/api/transactions?type=SELL&recordKind=ASSET")).body.items[0];

      expect(await stock()).toEqual(before);
      expect(sale).toMatchObject({ costOfSale: "100.00", profit: "50.00" });
    });
  });

  describe("suggestion and catalog protection", () => {
    it("suggests the place of the latest entry of either kind", async () => {
      const { f } = await setup();

      await postTransaction(f);
      await postService(f, { accountId: f.otherAccountId });

      expect((await f.agent.get("/api/transactions/suggestion")).body).toEqual({
        gameId: f.gameId,
        accountId: f.otherAccountId,
        serverId: null,
      });
    });

    it("keeps service transactions after customer deletion and protects their catalog references", async () => {
      const { f } = await setup();
      const customer = (await f.agent.post("/api/customers").send({ name: "Ana" })).body;
      const bookings = [];

      for (const status of ["IN_PROGRESS", "CANCELED"]) {
        const response = await postService(f, {
          status,
          accountId: f.otherAccountId,
          serverId: f.serverId,
          customerId: customer.id,
        });

        bookings.push(serviceTransactionSchema.parse(response.body));
      }

      expect((await f.agent.delete(`/api/customers/${customer.id}`)).status).toBe(204);

      for (const booking of bookings) {
        const response = await f.agent.get(`/api/transactions/${booking.id}`);

        expect(serviceTransactionSchema.parse(response.body)).toEqual({ ...booking, customer: null, customerId: null });
      }

      const results = await Promise.all([
        f.agent.delete(`/api/accounts/${f.otherAccountId}`),
        f.agent.delete(`/api/servers/${f.serverId}`),
        f.agent.delete(`/api/service-categories/${f.levelId}`),
      ]);

      expect(results.map(({ status }) => status)).toEqual([409, 409, 409]);
    });
  });
});
