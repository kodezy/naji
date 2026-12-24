import {
  type BulkDeleteInput,
  type BulkIdsQuery,
  bulkDeleteSchema,
  bulkIdsQuerySchema,
  type CreateCustomerInput,
  type CustomersQuery,
  createCustomerSchema,
  customersQuerySchema,
  type DeleteCustomerWithTransactionsInput,
  deleteCustomerWithTransactionsSchema,
  type SessionUser,
  type UpdateCustomerInput,
  updateCustomerSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { CustomersService } from "./customers.service.js";

@Controller("customers")
export class CustomersController {
  constructor(@Inject(CustomersService) private readonly customers: CustomersService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(customersQuerySchema)) query: CustomersQuery) {
    return this.customers.list(user.id, query);
  }

  @Get("overview")
  overview(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(customersQuerySchema)) query: CustomersQuery,
  ) {
    return this.customers.overview(user.id, query);
  }

  @Get("deletion-impact")
  deletionImpact(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(bulkIdsQuerySchema)) query: BulkIdsQuery,
  ) {
    return this.customers.deletionImpact(user.id, query.ids);
  }

  @Post(":id/delete-with-transactions")
  @HttpCode(204)
  removeWithTransactions(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(deleteCustomerWithTransactionsSchema)) body: DeleteCustomerWithTransactionsInput,
  ) {
    return this.customers.removeWithTransactions(user.id, id, body);
  }

  @Post("bulk-delete")
  @HttpCode(204)
  removeMany(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(bulkDeleteSchema)) body: BulkDeleteInput) {
    return this.customers.removeMany(user.id, body.ids);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.customers.get(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SessionUser,
    @Body(new ZodValidationPipe(createCustomerSchema)) body: CreateCustomerInput,
  ) {
    return this.customers.create(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateCustomerSchema)) body: UpdateCustomerInput,
  ) {
    return this.customers.update(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.customers.removeMany(user.id, [id]);
  }
}
