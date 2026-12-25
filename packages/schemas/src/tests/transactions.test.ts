import { describe, expect, it } from "vitest";

import {
  createAssetTransactionSchema,
  createTransactionSchema,
  suggestionSchema,
  transactionListQuerySchema,
  transactionLocationQuerySchema,
  transactionSchema,
  updateTransactionSchema,
} from "../transactions.js";

const base = {
  gameId: "g",
  accountId: "a",
  serverId: "w",
  type: "BUY",
  quantity: 2,
  total: "200.00",
  occurredOn: "2026-11-30T00:00",
} as const;

describe("createTransactionSchema", () => {
  it("accepts an existing asset", () => {
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x" }).success).toBe(true);
  });

  it.each(["BUY", "SELL"])("accepts a new asset and customer on %s", (type) => {
    const input = { ...base, type, newAsset: { name: " Sword ", categoryId: "c" }, newCustomer: { name: "Ana" } };

    expect(createAssetTransactionSchema.parse(input).newAsset).toEqual({ name: "Sword", categoryId: "c" });
  });

  it("requires exactly one of assetId and newAsset", () => {
    expect(createTransactionSchema.safeParse(base).success).toBe(false);
    expect(
      createTransactionSchema.safeParse({ ...base, assetId: "x", newAsset: { name: "S", categoryId: "c" } }).success,
    ).toBe(false);
  });

  it("accepts a reference in place of a name, with an optional category", () => {
    const reference = { referenceId: "r", locale: "pt-BR" };
    const { serverId: _, ...anywhere } = base;

    expect(createTransactionSchema.safeParse({ ...anywhere, newAsset: reference, newServer: reference }).success).toBe(
      true,
    );
    expect(createTransactionSchema.safeParse({ ...base, newAsset: { ...reference, categoryId: "c" } }).success).toBe(
      true,
    );
    expect(createTransactionSchema.safeParse({ ...base, newAsset: { ...reference, name: "S" } }).success).toBe(false);
  });

  it("refuses both serverId and newServer, and a new server on an edit", () => {
    const newServer = { referenceId: "r", locale: "en-US" };
    const { serverId: _, ...anywhere } = base;

    expect(createTransactionSchema.safeParse({ ...base, assetId: "x", newServer }).success).toBe(false);
    expect(updateTransactionSchema.safeParse({ ...anywhere, assetId: "x" }).success).toBe(true);
    expect(updateTransactionSchema.safeParse({ ...anywhere, assetId: "x", newServer }).success).toBe(false);
  });

  it("refuses both customerId and newCustomer", () => {
    const input = { ...base, assetId: "x", customerId: "c", newCustomer: { name: "Ana" } };

    expect(createTransactionSchema.safeParse(input).success).toBe(false);
  });

  it.each([0, 1.5, -1, Number.MAX_SAFE_INTEGER + 1])("refuses quantity %s", (quantity) => {
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x", quantity }).success).toBe(false);
  });

  it("refuses a non-positive total", () => {
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x", total: "0.00" }).success).toBe(false);
  });

  it("accepts an omitted account and server", () => {
    expect(
      createTransactionSchema.safeParse({
        gameId: "g",
        type: "BUY",
        quantity: 2,
        total: "200.00",
        occurredOn: "2026-11-30T00:00",
        assetId: "x",
      }).success,
    ).toBe(true);
  });
});

describe("transactionSchema", () => {
  it("accepts a null account", () => {
    expect(
      transactionSchema.safeParse({
        id: "t",
        recordKind: "ASSET",
        type: "BUY",
        gameId: "g",
        accountId: null,
        assetId: "x",
        serverId: null,
        customerId: null,
        quantity: 1,
        total: "10.00",
        unitPrice: "10.00",
        occurredOn: "2026-11-30T00:00",
        description: null,
        costOfSale: null,
        profit: null,
        createdAt: "2026-12-01T10:00:00.000Z",
        asset: { id: "x", name: "Sword" },
        account: null,
        server: null,
        customer: null,
        media: [],
      }).success,
    ).toBe(true);
  });

  it("requires media and caps it at three", () => {
    const sample = {
      id: "t",
      type: "BUY",
      gameId: "g",
      accountId: null,
      assetId: "x",
      serverId: null,
      customerId: null,
      quantity: 1,
      total: "10.00",
      unitPrice: "10.00",
      occurredOn: "2026-11-30T00:00",
      description: null,
      costOfSale: null,
      profit: null,
      createdAt: "2026-12-01T10:00:00.000Z",
      asset: { id: "x", name: "Sword" },
      account: null,
      server: null,
      customer: null,
    };

    expect(transactionSchema.safeParse(sample).success).toBe(false);
    expect(
      transactionSchema.safeParse({
        ...sample,
        media: [
          { id: "1", url: "/a" },
          { id: "2", url: "/b" },
          { id: "3", url: "/c" },
          { id: "4", url: "/d" },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("suggestionSchema", () => {
  it("accepts a null accountId", () => {
    expect(suggestionSchema.parse({ gameId: "g", accountId: null, serverId: "w" })).toEqual({
      gameId: "g",
      accountId: null,
      serverId: "w",
    });
  });
});

describe("updateTransactionSchema", () => {
  it("requires assetId and rejects inline creation", () => {
    expect(updateTransactionSchema.safeParse(base).success).toBe(false);
    expect(updateTransactionSchema.safeParse({ ...base, assetId: "x", newCustomer: { name: "Ana" } }).success).toBe(
      false,
    );
    expect(updateTransactionSchema.safeParse({ ...base, assetId: "x" }).success).toBe(true);
  });
});

describe("transactionListQuerySchema", () => {
  it("defaults to the newest first order", () => {
    expect(transactionListQuerySchema.parse({})).toMatchObject({ sort: "occurredOn", order: "desc" });
  });

  it("accepts every sortable column in both directions", () => {
    for (const sort of [
      "occurredOn",
      "type",
      "asset",
      "game",
      "account",
      "server",
      "customer",
      "quantity",
      "unitPrice",
      "total",
      "profit",
    ]) {
      for (const order of ["asc", "desc"]) {
        expect(transactionListQuerySchema.parse({ sort, order })).toMatchObject({ sort, order });
        expect(transactionLocationQuerySchema.parse({ sort, order })).toMatchObject({ sort, order });
      }
    }
  });

  it("rejects an unknown sort and an unknown order", () => {
    expect(transactionListQuerySchema.safeParse({ sort: "unknown" }).success).toBe(false);
    expect(transactionListQuerySchema.safeParse({ order: "up" }).success).toBe(false);
  });
});

const service = {
  recordKind: "SERVICE",
  gameId: "g",
  serviceId: "sv",
  status: "IN_PROGRESS",
  pricing: "FIXED",
  price: "120.00",
  startedAt: "2026-11-30T09:00",
} as const;

describe("service transaction schemas", () => {
  it("routes by record kind and keeps asset bodies without a discriminator valid", () => {
    expect(createTransactionSchema.parse(service).recordKind).toBe("SERVICE");
    expect(createTransactionSchema.parse({ ...base, assetId: "x" })).not.toHaveProperty("recordKind");
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x", recordKind: "OTHER" }).success).toBe(false);
  });

  it("requires exactly one of a known service or a new one with a trimmed name", () => {
    const { serviceId: _known, ...unregistered } = service;
    const created = (name: string) => ({ ...unregistered, newService: { name, serviceTypeId: "t" } });

    expect(createTransactionSchema.safeParse(unregistered).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...service, ...created("Dwarf quest") }).success).toBe(false);
    expect(createTransactionSchema.parse(created("  Dwarf quest "))).toMatchObject({
      newService: { name: "Dwarf quest", serviceTypeId: "t" },
    });
    expect(createTransactionSchema.safeParse(created("   ")).success).toBe(false);
    expect(createTransactionSchema.safeParse(created("x".repeat(101))).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...service, name: "Night run" }).success).toBe(false);
  });

  it("requires the known service on edit and refuses a new one", () => {
    const { serviceId: _known, ...unregistered } = service;

    expect(updateTransactionSchema.safeParse(service).success).toBe(true);
    expect(updateTransactionSchema.safeParse(unregistered).success).toBe(false);
    expect(
      updateTransactionSchema.safeParse({ ...service, newService: { name: "Dwarf quest", serviceTypeId: "t" } })
        .success,
    ).toBe(false);
  });

  it("refuses asset-only fields on a service and service fields on an asset", () => {
    expect(createTransactionSchema.safeParse({ ...service, quantity: 1 }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...service, assetId: "x" }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x", status: "COMPLETED" }).success).toBe(false);
  });

  it.each([
    ["a fixed service with a duration", { billableMinutes: 30 }, "billableMinutes"],
    ["a completed service without a completion time", { status: "COMPLETED" }, "completedAt"],
    ["a completion time on unfinished work", { completedAt: "2026-12-01T09:00" }, "completedAt"],
    ["a completion before the start", { status: "COMPLETED", completedAt: "2026-11-30T08:59" }, "completedAt"],
    [
      "a completed hourly service without a duration",
      { pricing: "HOURLY", status: "COMPLETED", completedAt: "2026-12-01T09:00" },
      "billableMinutes",
    ],
    ["a zero price", { price: "0.00" }, "price"],
    ["a price beyond the storage range", { price: "1000000000000.00" }, "price"],
    ["a duration beyond the bound", { pricing: "HOURLY", billableMinutes: 1_000_001 }, "billableMinutes"],
  ])("refuses %s", (_name, overrides, field) => {
    const result = createTransactionSchema.safeParse({ ...service, ...overrides });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map(({ path }) => path[0])).toContain(field);
  });

  it("accepts a completed hourly service and the largest price", () => {
    const completed = {
      ...service,
      status: "COMPLETED",
      pricing: "HOURLY",
      price: "999999999999.99",
      billableMinutes: 90,
      completedAt: "2026-11-30T10:30",
    };

    expect(createTransactionSchema.safeParse(completed).success).toBe(true);
  });

  it("accepts an hourly service in progress or canceled without a duration", () => {
    expect(createTransactionSchema.safeParse({ ...service, pricing: "HOURLY" }).success).toBe(true);
    expect(createTransactionSchema.safeParse({ ...service, pricing: "HOURLY", status: "CANCELED" }).success).toBe(true);
  });

  it("refuses an inline customer on edit", () => {
    expect(updateTransactionSchema.safeParse({ ...service, newCustomer: { name: "Ana" } }).success).toBe(false);
  });
});
