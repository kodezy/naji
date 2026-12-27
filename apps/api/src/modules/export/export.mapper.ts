import type { ExportDto } from "@naji/schemas";

import { toSafeInteger } from "../../shared/money/quantity.js";
import type { ExportRow } from "./export.repository.js";

export function toExportDto(row: ExportRow): ExportDto {
  return {
    id: row.id,
    status: row.status,
    requestedAt: row.requestedAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    byteSize: row.byteSize === null ? null : toSafeInteger(row.byteSize),
    missingAttachments: row.missingAttachments,
  };
}
