import { Module } from "@nestjs/common";

import { StocksController } from "./stocks.controller.js";
import { TransactionMediaService } from "./transaction-media.service.js";
import { TransactionsController } from "./transactions.controller.js";
import { TransactionsService } from "./transactions.service.js";

@Module({
  controllers: [TransactionsController, StocksController],
  providers: [TransactionsService, TransactionMediaService],
})
export class TransactionsModule {}
