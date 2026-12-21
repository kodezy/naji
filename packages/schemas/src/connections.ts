import { z } from "zod";

import { mcpLevelSchema } from "./mcp.js";

export const connectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  level: mcpLevelSchema,
  connectedAt: z.iso.datetime(),
});

export type Connection = z.infer<typeof connectionSchema>;
