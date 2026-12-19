import { Module } from "@nestjs/common";

import { TransactionMediaRepository } from "./media/media.repository.js";
import { TransactionMediaService } from "./media/media.service.js";
import { ServicesRepository } from "./services/services.repository.js";
import { ServicesService } from "./services/services.service.js";
import { TransactionsController } from "./transactions.controller.js";
import { TransactionsRepository } from "./transactions.repository.js";
import { TransactionsService } from "./transactions.service.js";

@Module({
  controllers: [TransactionsController],
  providers: [
    TransactionsRepository,
    TransactionMediaRepository,
    ServicesRepository,
    TransactionsService,
    TransactionMediaService,
    ServicesService,
  ],
})
export class TransactionsModule {}
