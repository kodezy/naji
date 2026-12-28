import { buffer } from "node:stream/consumers";

import { type CellValue, writeXlsxStreamSheets, type XlsxStreamSheet } from "hucre/xlsx";

import { toIsoDateTime } from "../../../shared/date/iso-date.js";
import { Decimal } from "../../../shared/money/decimal.js";
import { toSafeInteger } from "../../../shared/money/quantity.js";
import { serviceTotal } from "../../../shared/money/service-total.js";
import type { Labels } from "./labels.js";
import type { ExportedRecord, Snapshot } from "./snapshot.js";

const MINUTES_PER_HOUR = 60;
const FIRST_SPREADSHEET_DATE = new Date("1900-03-01T00:00:00.000Z");
const HEADER_STYLE = { font: { bold: true } };

const WIDTHS = { number: 8, text: 24, long: 48, count: 12, hours: 10, money: 18, dateTime: 20 };

type Format = keyof typeof WIDTHS;

type Column<Row> = { header: string; format: Format; value: (row: Row) => CellValue };

type Rows<Row> = AsyncIterable<Row> | (() => Promise<Row[]>);

export async function buildWorkbook(snapshot: Snapshot, labels: Labels): Promise<Buffer> {
  const { sheets, columns } = labels;
  const catalogColumns: Column<{ name: string; game: { name: string } }>[] = [
    { header: columns.game, format: "text", value: ({ game }) => game.name },
    { header: columns.name, format: "text", value: ({ name }) => name },
  ];

  const stream = writeXlsxStreamSheets([
    sheet(labels, sheets.transactions, snapshot.trades(), tradeColumns(labels)),
    sheet(labels, sheets.services, snapshot.services(), serviceColumns(labels)),
    sheet(labels, sheets.inventory, snapshot.inventory, [
      { header: columns.game, format: "text", value: ({ game }) => game.name },
      { header: columns.account, format: "text", value: ({ account }) => account?.name ?? null },
      { header: columns.server, format: "text", value: ({ server }) => server?.name ?? null },
      { header: columns.category, format: "text", value: ({ asset }) => asset.category.name },
      { header: columns.asset, format: "text", value: ({ asset }) => asset.name },
      { header: columns.quantity, format: "count", value: ({ quantity }) => toSafeInteger(quantity) },
      {
        header: columns.averageCost,
        format: "money",
        value: ({ cost, quantity }) => new Decimal(cost.toString()).dividedBy(quantity.toString()).toNumber(),
      },
      { header: columns.totalCost, format: "money", value: ({ cost }) => cost.toNumber() },
    ]),
    sheet(labels, sheets.customers, snapshot.customers, [
      { header: columns.name, format: "text", value: ({ name }) => name },
      { header: columns.phone, format: "text", value: ({ phone }) => phone },
      {
        header: columns.communities,
        format: "long",
        value: ({ communities }) => communities.map(({ community }) => community.name).join(", ") || null,
      },
      { header: columns.createdAt, format: "dateTime", value: ({ createdAt }) => dateCell(createdAt, labels) },
    ]),
    sheet(labels, sheets.communities, snapshot.communities, [
      { header: columns.name, format: "text", value: ({ name }) => name },
      { header: columns.link, format: "long", value: ({ link }) => link },
      { header: columns.communityNote, format: "long", value: ({ note }) => note },
      { header: columns.members, format: "count", value: ({ _count }) => _count.members },
      { header: columns.createdAt, format: "dateTime", value: ({ createdAt }) => dateCell(createdAt, labels) },
    ]),
    sheet(labels, sheets.games, snapshot.games, [
      { header: columns.name, format: "text", value: ({ name }) => name },
      { header: columns.createdAt, format: "dateTime", value: ({ createdAt }) => dateCell(createdAt, labels) },
    ]),
    sheet(labels, sheets.accounts, snapshot.accounts, catalogColumns),
    sheet(labels, sheets.servers, snapshot.servers, catalogColumns),
    sheet(labels, sheets.assets, snapshot.assets, [
      { header: columns.game, format: "text", value: ({ game }) => game.name },
      { header: columns.category, format: "text", value: ({ category }) => category.name },
      { header: columns.name, format: "text", value: ({ name }) => name },
    ]),
    sheet(labels, sheets.serviceNames, snapshot.serviceNames, [
      { header: columns.game, format: "text", value: ({ game }) => game.name },
      { header: columns.serviceCategory, format: "text", value: ({ serviceCategory }) => serviceCategory.name },
      { header: columns.name, format: "text", value: ({ name }) => name },
    ]),
    sheet(labels, sheets.assetCategories, snapshot.assetCategories, catalogColumns),
    sheet(labels, sheets.serviceCategories, snapshot.serviceCategories, catalogColumns),
  ]);

  return buffer(stream);
}

export function attachmentName({ position, filename }: { position: number; filename: string }): string {
  return `${position + 1}-${filename.replace(/[\\/]/g, "_")}`;
}

function sheet<Row>(labels: Labels, name: string, rows: Rows<Row>, columns: Column<Row>[]): XlsxStreamSheet {
  const formats: Partial<Record<Format, string>> = {
    count: "#,##0",
    hours: "0.00",
    money: labels.moneyFormat,
    dateTime: labels.dateTimeFormat,
  };

  async function* cells() {
    yield columns.map(({ header }) => ({ value: header, style: HEADER_STYLE }));

    for await (const row of typeof rows === "function" ? await rows() : rows) {
      yield columns.map(({ value }) => value(row));
    }
  }

  return {
    name,
    rows: cells(),
    columns: columns.map(({ format }) => ({ width: WIDTHS[format], numFmt: formats[format] })),
    freezePane: { rows: 1 },
  };
}

function tradeColumns(labels: Labels): Column<ExportedRecord>[] {
  const { columns, types } = labels;

  return [
    { header: columns.number, format: "number", value: ({ number }) => number },
    { header: columns.date, format: "dateTime", value: ({ occurredOn }) => dateCell(occurredOn, labels) },
    { header: columns.type, format: "text", value: ({ type }) => type && types[type] },
    { header: columns.game, format: "text", value: ({ game }) => game.name },
    { header: columns.account, format: "text", value: ({ account }) => account?.name ?? null },
    { header: columns.server, format: "text", value: ({ server }) => server?.name ?? null },
    { header: columns.category, format: "text", value: ({ asset }) => asset?.category.name ?? null },
    { header: columns.asset, format: "text", value: ({ asset }) => asset?.name ?? null },
    { header: columns.quantity, format: "count", value: quantityOf },
    { header: columns.unitPrice, format: "money", value: unitPrice },
    { header: columns.total, format: "money", value: ({ total }) => total?.toNumber() ?? null },
    { header: columns.costOfSale, format: "money", value: ({ costOfSale }) => costOfSale?.toNumber() ?? null },
    { header: columns.profit, format: "money", value: ({ profit }) => profit?.toNumber() ?? null },
    { header: columns.customer, format: "text", value: ({ customer }) => customer?.name ?? null },
    { header: columns.note, format: "long", value: ({ description }) => description },
    { header: columns.attachments, format: "long", value: attachmentNames },
  ];
}

function serviceColumns(labels: Labels): Column<ExportedRecord>[] {
  const { columns, statuses, pricings } = labels;

  return [
    { header: columns.number, format: "number", value: ({ number }) => number },
    { header: columns.status, format: "text", value: (row) => statuses[detailOf(row).status] },
    { header: columns.startedAt, format: "dateTime", value: (row) => dateCell(detailOf(row).startedAt, labels) },
    { header: columns.completedAt, format: "dateTime", value: (row) => dateCell(detailOf(row).completedAt, labels) },
    { header: columns.game, format: "text", value: ({ game }) => game.name },
    { header: columns.account, format: "text", value: ({ account }) => account?.name ?? null },
    { header: columns.server, format: "text", value: ({ server }) => server?.name ?? null },
    { header: columns.serviceCategory, format: "text", value: (row) => detailOf(row).service.serviceCategory.name },
    { header: columns.service, format: "text", value: (row) => detailOf(row).service.name },
    { header: columns.pricing, format: "text", value: (row) => pricings[detailOf(row).pricing] },
    { header: columns.price, format: "money", value: (row) => detailOf(row).price.toNumber() },
    { header: columns.hours, format: "hours", value: hoursOf },
    { header: columns.total, format: "money", value: totalOfService },
    { header: columns.profit, format: "money", value: ({ profit }) => profit?.toNumber() ?? null },
    { header: columns.customer, format: "text", value: ({ customer }) => customer?.name ?? null },
    { header: columns.note, format: "long", value: ({ description }) => description },
    { header: columns.attachments, format: "long", value: attachmentNames },
  ];
}

function detailOf({ id, serviceDetail }: ExportedRecord) {
  if (!serviceDetail) {
    throw new Error(`Service transaction ${id} has no details`);
  }

  return serviceDetail;
}

function quantityOf({ quantity }: ExportedRecord): number | null {
  return quantity === null ? null : toSafeInteger(quantity);
}

function unitPrice({ total, quantity }: ExportedRecord): number | null {
  return total && quantity ? new Decimal(total.toString()).dividedBy(quantity.toString()).toNumber() : null;
}

function hoursOf(row: ExportedRecord): number | null {
  const { billableMinutes } = detailOf(row);

  return billableMinutes === null ? null : billableMinutes / MINUTES_PER_HOUR;
}

function totalOfService(row: ExportedRecord): number | null {
  const detail = detailOf(row);

  return serviceTotal({ ...detail, price: detail.price.toFixed(2) })?.toNumber() ?? null;
}

function attachmentNames({ media }: ExportedRecord): string | null {
  return media.map(attachmentName).join(", ") || null;
}

function dateCell(date: Date | null, { dateTimeFormat }: Labels): Date | string | null {
  if (!date || date >= FIRST_SPREADSHEET_DATE) {
    return date;
  }

  const [year = "", month = "", day = "", time = ""] = toIsoDateTime(date).split(/[-T]/);

  return dateTimeFormat.startsWith("dd") ? `${day}/${month}/${year} ${time}` : `${month}/${day}/${year} ${time}`;
}
