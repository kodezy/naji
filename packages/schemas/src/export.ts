import { z } from "zod";

import { EMAIL_LOCALES } from "./auth.js";

export const exportSchema = z.object({
  id: z.string(),
  status: z.enum(["PENDING", "READY", "FAILED"]),
  requestedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable(),
  byteSize: z.number().int().nullable(),
  missingAttachments: z.number().int(),
});

export const createExportSchema = z.strictObject({ locale: z.enum(EMAIL_LOCALES) });

export type ExportDto = z.infer<typeof exportSchema>;
export type CreateExportInput = z.infer<typeof createExportSchema>;
