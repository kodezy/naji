import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { McpController } from "./mcp.controller.js";

@Module({
  imports: [AuthModule],
  controllers: [McpController],
})
export class McpModule {}
