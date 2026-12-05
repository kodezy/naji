import { Module } from "@nestjs/common";

import { StocksController } from "./stocks.controller.js";
import { TransactionsController } from "./transactions.controller.js";
import { TransactionsService } from "./transactions.service.js";

@Module({
  controllers: [TransactionsController, StocksController],
  providers: [TransactionsService],
})
export class TransactionsModule {}
