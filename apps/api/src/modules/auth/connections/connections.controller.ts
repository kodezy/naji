import { Controller, Delete, Get, HttpCode, Inject, Param } from "@nestjs/common";

import { CurrentUser } from "../current-user.decorator.js";
import { ConnectionsService } from "./connections.service.js";

@Controller("connections")
export class ConnectionsController {
  constructor(@Inject(ConnectionsService) private readonly connections: ConnectionsService) {}

  @Get()
  list(@CurrentUser() user: { id: string }) {
    return this.connections.list(user.id);
  }

  @Delete(":clientId")
  @HttpCode(204)
  disconnect(@CurrentUser() user: { id: string }, @Param("clientId") clientId: string) {
    return this.connections.disconnect(user.id, clientId);
  }
}
