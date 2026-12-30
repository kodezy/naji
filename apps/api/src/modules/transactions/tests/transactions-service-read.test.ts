import { transactionLocationSchema, transactionPageSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
  serviceBody,
} from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("mixed transaction history", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function list(f: LedgerFixture, query = "") {
    return transactionPageSchema.parse((await f.agent.get(`/api/transactions?${query}`)).body);
  }

  async function locate(f: LedgerFixture, id: string, query = "") {
    return transactionLocationSchema.parse((await f.agent.get(`/api/transactions/${id}/location?${query}`)).body).page;
  }

  async function populate() {
    const { app } = await ready;
    const f = await createLedgerFixture(app);
    const customer = (await f.agent.post("/api/customers").send({ name: "Beatriz" })).body;

    await postTransaction(f, { quantity: 5, total: "500.00", occurredOn: "2026-11-01T08:00" });
    await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "150.00",
      occurredOn: "2026-11-02T08:00",
      description: "Sword to Ana",
    });
    await postTransaction(f, { assetId: f.goldId, quantity: 100, total: "40.00", occurredOn: "2026-12-01T08:00" });
    await postService(f, {
      startedAt: "2026-11-30T22:00",
      status: "COMPLETED",
      completedAt: "2026-12-01T01:00",
      customerId: customer.id,
    });
    await postService(f, {
      serviceId: f.barrowsGlovesId,
      startedAt: "2026-11-15T10:00",
      description: "Escort the merchant",
    });
    await postService(f, {
      startedAt: "2026-11-20T10:00",
      status: "CANCELED",
      pricing: "HOURLY",
      price: "70.00",
      billableMinutes: 45,
    });
    await postService(f, {
      startedAt: "2026-12-01T08:00",
      status: "COMPLETED",
      completedAt: "2026-12-01T08:00",
      price: "99.00",
    });

    return { f, customer };
  }

  it("lists both kinds by their effective date and breaks a tie with the registration order", async () => {
    const { f } = await populate();
    const page = await list(f);

    expect(page.total).toBe(7);
    expect(page.items.map((item) => [item.recordKind, item.occurredOn])).toEqual([
      ["SERVICE", "2026-12-01T08:00"],
      ["ASSET", "2026-12-01T08:00"],
      ["SERVICE", "2026-12-01T01:00"],
      ["SERVICE", "2026-11-20T10:00"],
      ["SERVICE", "2026-11-15T10:00"],
      ["ASSET", "2026-11-02T08:00"],
      ["ASSET", "2026-11-01T08:00"],
    ]);
  });

  it("places a service started in November and completed in December in December", async () => {
    const { f } = await populate();
    const december = await list(f, "from=2026-12-01&to=2026-12-31&recordKind=SERVICE");
    const november = await list(f, "from=2026-11-01&to=2026-11-30&recordKind=SERVICE");

    expect(december.items.map(({ occurredOn }) => occurredOn)).toEqual(["2026-12-01T08:00", "2026-12-01T01:00"]);
    expect(november.items.map(({ occurredOn }) => occurredOn)).toEqual(["2026-11-20T10:00", "2026-11-15T10:00"]);
  });

  it("filters by kind and by service status before pagination", async () => {
    const { f } = await populate();

    expect((await list(f, "recordKind=ASSET")).total).toBe(3);
    expect((await list(f, "recordKind=SERVICE")).total).toBe(4);
    expect((await list(f, "recordKind=SERVICE&status=COMPLETED&pageSize=1")).total).toBe(2);
    expect((await list(f, "recordKind=SERVICE&status=CANCELED")).items).toHaveLength(1);
    expect((await list(f, "status=IN_PROGRESS")).items.map(({ recordKind }) => recordKind)).toEqual(["SERVICE"]);
  });

  it("lets asset and category filters match asset entries only", async () => {
    const { f } = await populate();

    expect((await list(f, `assetId=${f.swordId}`)).items.map(({ recordKind }) => recordKind)).toEqual([
      "ASSET",
      "ASSET",
    ]);
    expect((await list(f, `categoryId=${f.categoryId}`)).items.every(({ recordKind }) => recordKind === "ASSET")).toBe(
      true,
    );
    expect((await list(f, `assetId=${f.swordId}&recordKind=SERVICE`)).total).toBe(0);
  });

  it("applies the shared filters to both kinds and filters services by service category", async () => {
    const { f, customer } = await populate();

    expect((await list(f, `customerId=${customer.id}`)).total).toBe(1);
    expect((await list(f, `gameId=${f.gameId}`)).total).toBe(7);
    expect((await list(f, `serviceCategoryId=${f.questId}`)).items.map(({ occurredOn }) => occurredOn)).toEqual([
      "2026-11-15T10:00",
    ]);
    expect((await list(f, `serviceCategoryId=${f.levelId},${f.questId}`)).total).toBe(4);
  });

  it.each([
    ["the service category name", "level", 3],
    ["the service category name in another case", "QUEST", 1],
    ["the customer name", "beatriz", 1],
    ["a service note", "merchant", 1],
    ["an asset name", "gold", 1],
    ["an asset note", "sword to ana", 1],
  ])("searches by %s", async (_name, q, total) => {
    const { f } = await populate();

    expect((await list(f, `q=${q}`)).total).toBe(total);
  });

  it("resolves the current service category name in search after a rename", async () => {
    const { f } = await populate();

    await f.agent.patch(`/api/service-categories/${f.questId}`).send({ name: "Zeta quest" });

    const found = await list(f, "q=zeta");

    expect(found.items[0]).toMatchObject({ serviceCategory: { name: "Zeta quest" } });
    expect(found.items).toHaveLength(1);
    expect((await list(f, "q=quest")).items.map(({ recordKind }) => recordKind)).toEqual(["SERVICE"]);
  });

  it("searches by the name given to a service and keeps its category on the row", async () => {
    const { f } = await populate();

    const goblin = (
      await f.agent.post("/api/services").send({ gameId: f.gameId, serviceCategoryId: f.questId, name: "Goblin raid" })
    ).body;

    await postService(f, { serviceId: goblin.id, startedAt: "2026-12-02T08:00" });

    const found = await list(f, "q=goblin");

    expect(found.items).toHaveLength(1);
    expect(found.items[0]).toMatchObject({ name: "Goblin raid", serviceCategory: { name: "Quest" } });
  });

  it("sorts by the name each row shows, with services and assets together", async () => {
    const { f } = await populate();
    const names = (await list(f, "sort=asset&order=asc")).items.map((item) =>
      item.recordKind === "ASSET" ? item.asset.name : item.name,
    );

    expect(names).toEqual([...names].sort((left, right) => left.localeCompare(right, "en")));
  });

  it.each(["asc", "desc"])("keeps empty numeric values last when sorting %s", async (order) => {
    const { f } = await populate();

    for (const sort of ["quantity", "unitPrice", "total", "profit"] as const) {
      const kinds = (await list(f, `sort=${sort}&order=${order}`)).items.map((item) => {
        const value =
          sort === "quantity" || sort === "unitPrice" ? (item.recordKind === "ASSET" ? item[sort] : null) : item[sort];

        return value === null ? "empty" : "value";
      });
      const firstEmpty = kinds.indexOf("empty");

      expect(firstEmpty === -1 || kinds.slice(firstEmpty).every((kind) => kind === "empty")).toBe(true);
    }
  });

  it("shows no total or profit before completion and the recognized values after it", async () => {
    const { f } = await populate();
    const services = (await list(f, "recordKind=SERVICE")).items;

    expect(services.map((item) => item.recordKind === "SERVICE" && [item.status, item.total, item.profit])).toEqual([
      ["COMPLETED", "99.00", "99.00"],
      ["COMPLETED", "120.00", "120.00"],
      ["CANCELED", null, null],
      ["IN_PROGRESS", null, null],
    ]);
  });

  describe("linked location", () => {
    const queries = [
      "",
      "recordKind=SERVICE",
      "sort=asset&order=asc",
      "sort=total&order=desc",
      "sort=quantity&order=asc",
      "q=level",
      "from=2026-11-15&to=2026-12-01",
    ];

    it.each(queries)("finds every row on the page the list shows it on (%s)", async (query) => {
      const { f } = await populate();
      const size = 2;
      const everything = await list(f, `${query}&pageSize=100`);
      const pages = new Map<string, number>();

      for (let page = 1; page <= Math.ceil(everything.total / size); page += 1) {
        for (const { id } of (await list(f, `${query}&pageSize=${size}&page=${page}`)).items) {
          pages.set(id, page);
        }
      }

      expect(pages.size).toBe(everything.total);

      for (const { id } of everything.items) {
        expect(await locate(f, id, `${query}&pageSize=${size}`)).toBe(pages.get(id));
      }
    });

    it("answers 404 for a row outside the filtered history", async () => {
      const { f } = await populate();
      const asset = (await list(f, "recordKind=ASSET")).items[0];

      expect((await f.agent.get(`/api/transactions/${asset?.id}/location?recordKind=SERVICE`)).status).toBe(404);
    });
  });

  it("serves the same service on the detail route as on the list", async () => {
    const { f } = await populate();
    const [first] = (await list(f, "recordKind=SERVICE")).items;
    const detail = await f.agent.get(`/api/transactions/${first?.id}`);

    expect(detail.body).toEqual(first);
    expect(serviceBody(f)).toBeDefined();
  });
});
