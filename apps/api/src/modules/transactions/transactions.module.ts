import { Module } from "@nestjs/common";

import { CatalogModule } from "../catalog/catalog.module.js";
import { CustomersModule } from "../customers/customers.module.js";
import { AssetTransactionsRepository } from "./assets/asset-transactions.repository.js";
import { AssetTransactionsService } from "./assets/asset-transactions.service.js";
import { TransactionMediaRepository } from "./media/transaction-media.repository.js";
import { TransactionMediaService } from "./media/transaction-media.service.js";
import { ReferenceResolver } from "./references.js";
import { ServiceTransactionsRepository } from "./services/service-transactions.repository.js";
import { ServiceTransactionsService } from "./services/service-transactions.service.js";
import { TransactionsController } from "./transactions.controller.js";
import { TransactionsRepository } from "./transactions.repository.js";
import { TransactionsService } from "./transactions.service.js";

@Module({
  imports: [CatalogModule, CustomersModule],
  controllers: [TransactionsController],
  providers: [
    TransactionsRepository,
    TransactionMediaRepository,
    ReferenceResolver,
    AssetTransactionsRepository,
    ServiceTransactionsRepository,
    AssetTransactionsService,
    TransactionsService,
    TransactionMediaService,
    ServiceTransactionsService,
  ],
  exports: [TransactionsService, TransactionMediaService],
})
export class TransactionsModule {}
