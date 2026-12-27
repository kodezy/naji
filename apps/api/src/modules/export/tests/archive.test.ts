import { buffer } from "node:stream/consumers";

import { assetTransactionSchema, type EmailLocale, serviceTransactionSchema } from "@naji/schemas";
import { readXlsx } from "hucre/xlsx";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { attach, testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
  signUp,
} from "../../../../test/support/ledger-fixture.js";
import { unzip } from "../../../../test/support/zip.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { StorageService } from "../../../shared/storage/storage.service.js";
import { LABELS } from "../archive/labels.js";
import { ExportBuilder } from "../export.builder.js";

const BUCKET = process.env.S3_BUCKET_TEST ?? "";

type Exported = { files: Map<string, Buffer>; missing: string[]; sheets: Record<string, unknown[][]> };

describe("data export archive", () => {
  const ready = testApp();
  let fixture: LedgerFixture;

  beforeAll(async () => {
    await (await ready).app.get(StorageService).ensureBucket(BUCKET);
  });

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
    fixture = await createLedgerFixture(app);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await (await ready).app.close();
  });

  async function exportOf(email = "player@mail.com", locale: EmailLocale = "pt-BR"): Promise<Exported> {
    const { app } = await ready;
    const { id } = await app.get(PrismaService).user.findUniqueOrThrow({ where: { email } });
    const { stream, missing } = await app.get(ExportBuilder).build(id, locale);
    const files = await unzip(await buffer(stream));
    const workbook = await readXlsx(files.get("naji.xlsx") ?? Buffer.alloc(0));

    return { files, missing, sheets: Object.fromEntries(workbook.sheets.map(({ name, rows }) => [name, rows])) };
  }

  async function upload(transactionId: string, content: Buffer, filename: string): Promise<void> {
    const response = await attach(fixture.agent, `/api/transactions/${transactionId}/media`, content, { filename });

    expect(response.status).toBe(201);
  }

  async function trade(overrides: Record<string, unknown>) {
    const response = await postTransaction(fixture, overrides);

    expect(response.status).toBe(201);

    return assetTransactionSchema.parse(response.body);
  }

  async function service(overrides: Record<string, unknown>) {
    const response = await postService(fixture, overrides);

    expect(response.status).toBe(201);

    return serviceTransactionSchema.parse(response.body);
  }

  it("writes trades and services numbered together by date, with their values", async () => {
    await trade({ quantity: 4, total: "100.00", occurredOn: "2026-11-01T10:30" });
    await service({
      status: "COMPLETED",
      pricing: "HOURLY",
      price: "50.00",
      billableMinutes: 90,
      startedAt: "2026-11-02T09:00",
      completedAt: "2026-11-02T11:15",
    });
    await trade({
      type: "SELL",
      quantity: 1,
      total: "40.50",
      occurredOn: "2026-11-03T00:00",
      description: "=1+1",
      newCustomer: { name: "Ana" },
      accountId: fixture.accountId,
    });
    await service({ pricing: "HOURLY", price: "80.00", startedAt: "2026-11-04T09:00" });

    const { sheets } = await exportOf();

    expect(sheets.Transações?.slice(1)).toEqual([
      [
        1,
        new Date("2026-11-01T10:30Z"),
        "Compra",
        "Tibia",
        "Main",
        "Antica",
        "Item",
        "Sword",
        4,
        25,
        100,
        null,
        null,
        null,
        null,
        null,
      ],
      [
        3,
        new Date("2026-11-03T00:00Z"),
        "Venda",
        "Tibia",
        "Main",
        "Antica",
        "Item",
        "Sword",
        1,
        40.5,
        40.5,
        25,
        15.5,
        "Ana",
        "=1+1",
        null,
      ],
    ]);
    expect(sheets.Serviços?.slice(1)).toEqual([
      [
        2,
        "Concluído",
        new Date("2026-11-02T09:00Z"),
        new Date("2026-11-02T11:15Z"),
        "Tibia",
        null,
        null,
        "Level",
        "Night run",
        "Hora",
        50,
        1.5,
        75,
        75,
        null,
        null,
        null,
      ],
      [
        4,
        "Em andamento",
        new Date("2026-11-04T09:00Z"),
        null,
        "Tibia",
        null,
        null,
        "Level",
        "Night run",
        "Hora",
        80,
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    ]);
  });

  it("writes stock in hand, customers, communities, and the catalog", async () => {
    const { agent } = fixture;
    const community = (await agent.post("/api/communities").send({ name: "Guild", note: "Oi" })).body;

    expect(
      (await agent.post("/api/customers").send({ name: "Bia", phone: "+5511987654321", communityIds: [community.id] }))
        .status,
    ).toBe(201);
    await trade({ quantity: 3, total: "100.00", accountId: undefined, serverId: undefined });
    await trade({ assetId: fixture.goldId, quantity: 2, total: "10.00" });
    await trade({ assetId: fixture.goldId, type: "SELL", quantity: 2, total: "12.00", occurredOn: "2026-11-02T00:00" });

    const { sheets } = await exportOf();
    const [stock, ...otherStocks] = sheets.Estoque?.slice(1) ?? [];

    expect(stock?.slice(0, 6)).toEqual(["Tibia", null, null, "Item", "Sword", 3]);
    expect(stock?.[6]).toBeCloseTo(33.3333, 3);
    expect(stock?.[7]).toBe(100);
    expect(otherStocks).toEqual([]);
    expect(sheets.Clientes?.slice(1)).toEqual([["Bia", "+5511987654321", "Guild", expect.any(Date)]]);
    expect(sheets.Comunidades?.slice(1)).toEqual([["Guild", null, "Oi", 1, expect.any(Date)]]);
    expect(sheets.Jogos?.slice(1)).toEqual([["Tibia", expect.any(Date)]]);
    expect(sheets.Contas?.slice(1)).toEqual([
      ["Tibia", "Alt"],
      ["Tibia", "Main"],
    ]);
    expect(sheets.Servidores?.slice(1)).toEqual([["Tibia", "Antica"]]);
    expect(sheets.Ativos?.slice(1)).toEqual([
      ["Tibia", "Currency", "Gold"],
      ["Tibia", "Item", "Sword"],
    ]);
    expect(sheets["Serviços cadastrados"]?.slice(1)).toEqual([
      ["Tibia", "Quest", "Dwarf quest"],
      ["Tibia", "Level", "Night run"],
    ]);
    expect(sheets["Categorias de ativos"]).toContainEqual(["Tibia", "Item"]);
    expect(sheets["Categorias de serviços"]).toContainEqual(["Tibia", "Quest"]);
  });

  it.each(["pt-BR", "en-US"] as const)(
    "names every sheet and column in %s for an account without records",
    async (locale) => {
      const { app } = await ready;

      await signUp(app, "empty@mail.com");

      const { files, missing, sheets } = await exportOf("empty@mail.com", locale);

      expect([...files.keys()]).toEqual(["naji.xlsx"]);
      expect(missing).toEqual([]);
      expect(Object.keys(sheets)).toEqual(Object.values(LABELS[locale].sheets));

      for (const rows of Object.values(sheets)) {
        expect(rows).toHaveLength(1);
        expect(rows[0]).not.toContain(null);
      }
    },
  );

  it("keeps attachment bytes identical, in the folder of their record", async () => {
    await trade({ occurredOn: "2026-10-01T00:00", quantity: 5 });

    const { id } = await trade({ occurredOn: "2026-11-01T00:00" });
    const photo = await sharp({ create: { width: 40, height: 40, channels: 3, background: "red" } })
      .png()
      .toBuffer();

    await upload(id, Buffer.from("primeira nota"), "nota.txt");
    await upload(id, Buffer.from("segunda nota"), "nota.txt");
    await upload(id, photo, "ação.png");

    const { files, missing, sheets } = await exportOf();

    expect([...files.keys()]).toEqual([
      "naji.xlsx",
      "anexos/2/1-nota.txt",
      "anexos/2/2-nota.txt",
      "anexos/2/3-ação.png",
    ]);
    expect(files.get("anexos/2/1-nota.txt")?.toString()).toBe("primeira nota");
    expect(files.get("anexos/2/2-nota.txt")?.toString()).toBe("segunda nota");
    expect(files.get("anexos/2/3-ação.png")?.equals(photo)).toBe(true);
    expect(sheets.Transações?.[2]?.at(-1)).toBe("1-nota.txt, 2-nota.txt, 3-ação.png");
    expect(missing).toEqual([]);
  });

  it("lists an attachment missing from storage and keeps the others", async () => {
    const { app } = await ready;
    const { id } = await trade({});

    await upload(id, Buffer.from("perdida"), "perdida.txt");
    await upload(id, Buffer.from("guardada"), "guardada.txt");

    const lost = await app.get(PrismaService).transactionMedia.findFirstOrThrow({ where: { filename: "perdida.txt" } });

    await app.get(StorageService).delete(BUCKET, lost.storageKey);

    const { files, missing } = await exportOf("player@mail.com", "en-US");

    expect(missing).toEqual(["attachments/1/1-perdida.txt"]);
    expect(files.get("missing-attachments.txt")?.toString()).toBe("attachments/1/1-perdida.txt\n");
    expect(files.get("attachments/1/2-guardada.txt")?.toString()).toBe("guardada");
  });

  it("fails the archive when storage fails for another reason", async () => {
    const { app } = await ready;
    const { id } = await trade({});

    await upload(id, Buffer.from("nota"), "nota.txt");
    vi.spyOn(app.get(StorageService), "getStream").mockRejectedValue(new Error("storage is down"));

    await expect(exportOf()).rejects.toThrow("storage is down");
  });

  it("never includes another user's data", async () => {
    const { app } = await ready;
    const { id } = await trade({ description: "segredo", newCustomer: { name: "Ana" } });

    await upload(id, Buffer.from("segredo"), "segredo.txt");
    await signUp(app, "other@mail.com");

    const { files, sheets } = await exportOf("other@mail.com");

    expect([...files.keys()]).toEqual(["naji.xlsx"]);
    expect(Object.values(sheets).every((rows) => rows.length === 1)).toBe(true);
  });

  it("writes a date that spreadsheets cannot represent as text", async () => {
    await trade({ occurredOn: "1850-02-01T08:05" });

    expect((await exportOf()).sheets.Transações?.[1]?.[1]).toBe("01/02/1850 08:05");
    expect((await exportOf("player@mail.com", "en-US")).sheets.Transactions?.[1]?.[1]).toBe("02/01/1850 08:05");
  });
});
