import { Module } from "@nestjs/common";

import { TransactionMediaRepository } from "./media/media.repository.js";
import { TransactionMediaService } from "./media/media.service.js";
import { ServiceRecordRepository } from "./service-record/service-record.repository.js";
import { ServiceRecordService } from "./service-record/service-record.service.js";
import { TransactionsController } from "./transactions.controller.js";
import { TransactionsRepository } from "./transactions.repository.js";
import { TransactionsService } from "./transactions.service.js";

@Module({
  controllers: [TransactionsController],
  providers: [
    TransactionsRepository,
    TransactionMediaRepository,
    ServiceRecordRepository,
    TransactionsService,
    TransactionMediaService,
    ServiceRecordService,
  ],
})
export class TransactionsModule {}
