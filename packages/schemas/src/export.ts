import { z } from "zod";

import { LOCALES } from "./common.js";

export const EXPORT_OUTCOMES = ["started", "busy", "failed"] as const;

export const exportQuerySchema = z.strictObject({ locale: z.enum(LOCALES), ticket: z.uuid() });

export type ExportOutcome = (typeof EXPORT_OUTCOMES)[number];
export type ExportQuery = z.infer<typeof exportQuerySchema>;

export function exportCookieName(ticket: string): string {
  return `naji_export_${ticket}`;
}
