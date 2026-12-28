import type { SessionUser } from "@naji/schemas";
import { Controller, Delete, Get, HttpCode, Inject, Param } from "@nestjs/common";

import { CurrentUser } from "../session/current-user.decorator.js";
import { ConnectionsService } from "./connections.service.js";

@Controller("connections")
export class ConnectionsController {
  constructor(@Inject(ConnectionsService) private readonly connections: ConnectionsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser) {
    return this.connections.list(user.id);
  }

  @Delete()
  @HttpCode(204)
  disconnectAll(@CurrentUser() user: SessionUser) {
    return this.connections.disconnectAll(user.id);
  }

  @Delete(":clientId")
  @HttpCode(204)
  disconnect(@CurrentUser() user: SessionUser, @Param("clientId") clientId: string) {
    return this.connections.disconnect(user.id, clientId);
  }
}
