import { z } from "zod";

import { sessionUserSchema } from "./auth.js";

export const MCP_SCOPES = ["mcp:read", "mcp:write", "mcp:delete"] as const;

export const mcpLevelSchema = z.enum(["read", "write", "delete"]);

export type McpLevel = z.infer<typeof mcpLevelSchema>;

export function mcpLevel(scopes: readonly string[]): McpLevel | null {
  if (scopes.includes("mcp:delete")) {
    return "delete";
  }

  if (scopes.includes("mcp:write")) {
    return "write";
  }

  if (scopes.includes("mcp:read")) {
    return "read";
  }

  return null;
}

export const getMeOutputSchema = z.object({
  user: sessionUserSchema,
  level: mcpLevelSchema,
  now: z.string(),
});
