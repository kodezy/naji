import { Module } from "@nestjs/common";

import { ReferenceModule } from "../reference/reference.module.js";
import { TransactionsModule } from "../transactions/transactions.module.js";
import { AccountsController } from "./accounts/accounts.controller.js";
import { AccountsRepository } from "./accounts/accounts.repository.js";
import { AccountsService } from "./accounts/accounts.service.js";
import { AssetsController } from "./assets/assets.controller.js";
import { AssetsRepository } from "./assets/assets.repository.js";
import { AssetsService } from "./assets/assets.service.js";
import { CategoriesController } from "./assets/categories/categories.controller.js";
import { CategoriesRepository } from "./assets/categories/categories.repository.js";
import { CategoriesService } from "./assets/categories/categories.service.js";
import { GamesController } from "./games/games.controller.js";
import { GamesRepository } from "./games/games.repository.js";
import { GamesService } from "./games/games.service.js";
import { ServersController } from "./servers/servers.controller.js";
import { ServersRepository } from "./servers/servers.repository.js";
import { ServersService } from "./servers/servers.service.js";
import { ServiceCategoriesController } from "./services/categories/service-categories.controller.js";
import { ServiceCategoriesRepository } from "./services/categories/service-categories.repository.js";
import { ServiceCategoriesService } from "./services/categories/service-categories.service.js";
import { ServicesController } from "./services/services.controller.js";
import { ServicesRepository } from "./services/services.repository.js";
import { ServicesService } from "./services/services.service.js";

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
  providers: [
    GamesRepository,
    GamesService,
    AccountsRepository,
    AccountsService,
    ServersRepository,
    ServersService,
    CategoriesRepository,
    CategoriesService,
    ServiceCategoriesRepository,
    ServiceCategoriesService,
    AssetsRepository,
    AssetsService,
    ServicesRepository,
    ServicesService,
  ],
  exports: [
    GamesService,
    AccountsService,
    ServersService,
    CategoriesService,
    ServiceCategoriesService,
    AssetsService,
    ServicesService,
  ],
})
export class CatalogModule {}
