import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { CustomersModule } from "../customers/customers.module.js";
import { TransactionsModule } from "../transactions/transactions.module.js";
import { DeletionController } from "./deletion.controller.js";
import { DeletionService } from "./deletion.service.js";

@Module({
  imports: [AuthModule, CatalogModule, CustomersModule, TransactionsModule],
  controllers: [DeletionController],
  providers: [DeletionService],
})
export class DeletionModule {}
