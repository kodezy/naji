import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { All, Controller, HttpCode, Inject, Post, Req, Res } from "@nestjs/common";
import type { Response } from "express";

import { AppError } from "../../shared/http/app-error.js";
import { AccessTokenAuth, type AccessTokenRequest } from "../auth/oauth/access-token.guard.js";
import { RealtimeService } from "../realtime/realtime.service.js";
import { createMcpServer } from "./mcp.server.js";
import { MCP_TOOLS } from "./mcp.tools.js";
import type { RegisteredTool } from "./tools/tool.js";

@Controller("mcp")
@AccessTokenAuth()
export class McpController {
  constructor(
    @Inject(MCP_TOOLS) private readonly tools: RegisteredTool[],
    @Inject(RealtimeService) private readonly realtime: RealtimeService,
  ) {}

  @Post()
  @HttpCode(200)
  async handle(@Req() request: AccessTokenRequest, @Res() response: Response): Promise<void> {
    const server = createMcpServer(request.user, this.tools, (userId) => this.realtime.notify(userId));
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });

    response.on("close", () => {
      void transport.close();
      void server.close();
    });

    await server.connect(transport);
    await transport.handleRequest(request, response, request.body);
  }

  @All()
  notAllowed(@Res({ passthrough: true }) response: Response): never {
    response.setHeader("Allow", "POST");

    throw new AppError(405, "METHOD_NOT_ALLOWED", "Use POST");
  }
}
