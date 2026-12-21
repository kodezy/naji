import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { AccessTokenUser } from "../auth/access-token.guard.js";

const NOW_LENGTH = "YYYY-MM-DDTHH:mm".length;

export function createMcpServer(user: AccessTokenUser): McpServer {
  const server = new McpServer({ name: "naji", version: "1.0.0" });

  server.registerTool(
    "get_me",
    {
      title: "Get the signed-in user",
      description: "Returns the user this connection acts as, the access level, and the current UTC time.",
      outputSchema: {
        user: z.object({ id: z.string(), email: z.string(), name: z.string() }),
        level: z.enum(["read", "write", "delete"]),
        now: z.string(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => {
      const result = {
        user: { id: user.id, email: user.email, name: user.name },
        level: user.level,
        now: new Date().toISOString().slice(0, NOW_LENGTH),
      };

      return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
    },
  );

  return server;
}
