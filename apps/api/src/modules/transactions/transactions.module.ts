import { Module } from "@nestjs/common";

import { AssetsRepository } from "./assets/assets.repository.js";
import { AssetsService } from "./assets/assets.service.js";
import { TransactionMediaRepository } from "./media/media.repository.js";
import { TransactionMediaService } from "./media/media.service.js";
import { ReferenceResolver } from "./references.js";
import { ServicesRepository } from "./services/services.repository.js";
import { ServicesService } from "./services/services.service.js";
import { TransactionsController } from "./transactions.controller.js";
import { TransactionsRepository } from "./transactions.repository.js";
import { TransactionsService } from "./transactions.service.js";

@Module({
  exports: [TransactionsService, TransactionMediaService],
  controllers: [TransactionsController],
  providers: [
    TransactionsRepository,
    TransactionMediaRepository,
    ReferenceResolver,
    AssetsRepository,
    ServicesRepository,
    AssetsService,
    TransactionsService,
    TransactionMediaService,
    ServicesService,
  ],
})
export class TransactionsModule {}
