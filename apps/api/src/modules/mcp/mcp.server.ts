import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  type CallToolResult,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { Logger } from "@nestjs/common";
import { z } from "zod";

import { AppError, forbiddenScope } from "../../shared/http/app-error.js";
import { toAppError } from "../../shared/http/to-app-error.js";
import type { AccessTokenUser } from "../auth/oauth/access-token.guard.js";
import { allows, annotationsOf, levelOf, type RegisteredTool } from "./tools/tool.js";

const INSTRUCTIONS = [
  "Naji manages operations in virtual economies: trades of items, characters, and currencies, plus services, with customers, communities, stock, average cost, and realized profit.",
  "Money is a decimal string such as 1250.50, quantities are integers, period bounds are YYYY-MM-DD, and trade timestamps are YYYY-MM-DDTHH:mm in the person's local time, with no time zone.",
  "You have no clock of your own: get_me returns the current time in UTC. Convert it to the person's time zone before using it in a trade or a period, and ask for the time zone when you do not know it.",
  "Resolve every name to an id with the list tools before using it; never guess an id.",
  "Filters that take several ids take them as one comma-separated string.",
].join(" ");

const logger = new Logger("McpTool");

export function createMcpServer(
  user: AccessTokenUser,
  tools: readonly RegisteredTool[],
  onChange: (userId: string) => void = () => undefined,
): Server {
  const server = new Server(
    { name: "naji", version: "1.0.0" },
    { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
  );
  const byName = new Map(tools.map((tool) => [tool.name, tool]));

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools
      .filter((tool) => allows(user.level, levelOf(tool)))
      .map((tool) => ({
        name: tool.name,
        title: tool.title,
        description: tool.description,
        inputSchema: objectSchema(tool.input, "input"),
        outputSchema: objectSchema(tool.output, "output"),
        annotations: annotationsOf(tool.effect),
      })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = byName.get(request.params.name);

    if (!tool) {
      throw new McpError(ErrorCode.InvalidParams, `Unknown tool: ${request.params.name}`);
    }

    const result = await callTool(user, tool, request.params.arguments ?? {});

    if (tool.effect !== "read" && !result.isError) {
      onChange(user.id);
    }

    return result;
  });

  return server;
}

async function callTool(user: AccessTokenUser, tool: RegisteredTool, args: unknown): Promise<CallToolResult> {
  try {
    if (!allows(user.level, levelOf(tool))) {
      throw forbiddenScope("The access level of this connection does not allow this tool");
    }

    const parsed = tool.input.safeParse(args);

    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid request", parsed.error.issues);
    }

    const result = await tool.run(user, parsed.data);

    tool.output.parse(result);

    audit(user, tool, "ok");

    return {
      structuredContent: result as Record<string, unknown>,
      content: [{ type: "text", text: JSON.stringify(result) }],
    };
  } catch (error) {
    return failure(user, tool, error);
  }
}

function failure(user: AccessTokenUser, tool: RegisteredTool, error: unknown): CallToolResult {
  const body = errorBody(error);

  audit(user, tool, body.code);

  return { isError: true, content: [{ type: "text", text: JSON.stringify(body) }] };
}

function errorBody(error: unknown): { code: string; message: string; details?: unknown } {
  const known = toAppError(error);

  if (known) {
    return {
      code: known.code,
      message: known.message,
      ...(known.details === undefined ? {} : { details: known.details }),
    };
  }

  logger.error(error instanceof Error ? error.stack : String(error));

  return { code: "INTERNAL_ERROR", message: "Unexpected error" };
}

function audit(user: AccessTokenUser, tool: RegisteredTool, outcome: string): void {
  logger.log(JSON.stringify({ userId: user.id, clientId: user.clientId, tool: tool.name, outcome }));
}

function objectSchema(schema: z.ZodType, io: "input" | "output"): { type: "object" } & Record<string, unknown> {
  const { $schema: _, ...json } = z.toJSONSchema(schema, { io, unrepresentable: "any" });

  return { ...json, type: "object" };
}
