import { Module } from "@nestjs/common";

import { ReferenceModule } from "../reference/reference.module.js";
import { TransactionsModule } from "../transactions/transactions.module.js";
import { AccountsController } from "./accounts.controller.js";
import { AssetsController } from "./assets.controller.js";
import { CatalogRepository } from "./catalog.repository.js";
import { CatalogService } from "./catalog.service.js";
import { CategoriesController } from "./categories.controller.js";
import { GamesController } from "./games.controller.js";
import { ServersController } from "./servers.controller.js";
import { ServiceCategoriesController } from "./service-categories.controller.js";
import { ServicesController } from "./services.controller.js";

@Module({
  imports: [ReferenceModule, TransactionsModule],
  controllers: [
    GamesController,
    AccountsController,
    ServersController,
    CategoriesController,
    ServiceCategoriesController,
    ServicesController,
    AssetsController,
  ],
  providers: [CatalogRepository, CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
