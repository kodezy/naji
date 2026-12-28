import type { McpLevel } from "@naji/schemas";
import type { z } from "zod";

import type { AccessTokenUser } from "../../auth/oauth/access-token.guard.js";

export const MCP_TOOLS = Symbol("MCP_TOOLS");

export type McpEffect = "read" | "create" | "update" | "delete";

export type McpTool<I extends z.ZodType, O extends z.ZodType> = {
  name: string;
  title: string;
  effect: McpEffect;
  description: string;
  input: I;
  output: O;
  run: (user: AccessTokenUser, input: z.infer<I>) => Promise<z.infer<O>>;
};

export type RegisteredTool = Omit<McpTool<z.ZodType, z.ZodType>, "run"> & {
  run: (user: AccessTokenUser, input: unknown) => Promise<unknown>;
};

type McpAnnotations = {
  readOnlyHint: boolean;
  destructiveHint?: boolean;
  openWorldHint: false;
};

const LEVEL_OF_EFFECT: Record<McpEffect, McpLevel> = {
  read: "read",
  create: "write",
  update: "write",
  delete: "delete",
};

const LEVEL_RANK: Record<McpLevel, number> = { read: 0, write: 1, delete: 2 };

export function defineTool<I extends z.ZodType, O extends z.ZodType>(tool: McpTool<I, O>): RegisteredTool {
  return { ...tool, run: (user, input) => tool.run(user, input as z.infer<I>) };
}

export function levelOf(tool: Pick<RegisteredTool, "effect">): McpLevel {
  return LEVEL_OF_EFFECT[tool.effect];
}

export function allows(granted: McpLevel, required: McpLevel): boolean {
  return LEVEL_RANK[granted] >= LEVEL_RANK[required];
}

export function annotationsOf(effect: McpEffect): McpAnnotations {
  if (effect === "read") {
    return { readOnlyHint: true, openWorldHint: false };
  }

  return { readOnlyHint: false, destructiveHint: effect !== "create", openWorldHint: false };
}
