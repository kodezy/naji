import { Module } from "@nestjs/common";

import { AccountsController } from "./accounts.controller.js";
import { AssetsController } from "./assets.controller.js";
import { CatalogService } from "./catalog.service.js";
import { CategoriesController } from "./categories.controller.js";
import { GamesController } from "./games.controller.js";
import { WorldsController } from "./worlds.controller.js";

@Module({
  controllers: [GamesController, AccountsController, WorldsController, CategoriesController, AssetsController],
  providers: [CatalogService],
})
export class CatalogModule {}
