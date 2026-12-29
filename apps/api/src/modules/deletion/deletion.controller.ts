import {
  type DeleteCustomerWithTransactionsInput,
  type DeleteGameWithRecordsInput,
  type DeleteUserInput,
  deleteCustomerWithTransactionsSchema,
  deleteGameWithRecordsSchema,
  deleteUserSchema,
  type SessionUser,
} from "@naji/schemas";
import { Body, Controller, HttpCode, Inject, Param, Post } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/session/current-user.decorator.js";
import { DeletionService } from "./deletion.service.js";

@Controller()
export class DeletionController {
  constructor(@Inject(DeletionService) private readonly deletion: DeletionService) {}

  @Post("games/:id/delete-with-records")
  @HttpCode(204)
  deleteGame(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(deleteGameWithRecordsSchema)) body: DeleteGameWithRecordsInput,
  ) {
    return this.deletion.deleteGame(user.id, id, body);
  }

  @Post("customers/:id/delete-with-transactions")
  @HttpCode(204)
  deleteCustomer(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(deleteCustomerWithTransactionsSchema)) body: DeleteCustomerWithTransactionsInput,
  ) {
    return this.deletion.deleteCustomer(user.id, id, body);
  }

  @Post("me/delete")
  @HttpCode(204)
  deleteUser(
    @CurrentUser() user: SessionUser,
    @Body(new ZodValidationPipe(deleteUserSchema)) { token }: DeleteUserInput,
  ) {
    return this.deletion.deleteUser(user.id, token);
  }
}
