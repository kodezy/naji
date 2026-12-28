import {
  type InventoryBalanceQuery,
  type InventoryQuery,
  inventoryBalanceQuerySchema,
  inventoryQuerySchema,
  type SessionUser,
} from "@naji/schemas";
import { Controller, Get, Inject, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/session/current-user.decorator.js";
import { InventoryService } from "./inventory.service.js";

@Controller("inventory")
export class InventoryController {
  constructor(@Inject(InventoryService) private readonly inventory: InventoryService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(inventoryQuerySchema)) query: InventoryQuery) {
    return this.inventory.list(user.id, query);
  }

  @Get("balance")
  balance(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(inventoryBalanceQuerySchema)) query: InventoryBalanceQuery,
  ) {
    return this.inventory.balance(user.id, query);
  }
}
