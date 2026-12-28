import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { AccountsService } from "../catalog/accounts/accounts.service.js";
import { AssetsService } from "../catalog/assets/assets.service.js";
import { CategoriesService } from "../catalog/assets/categories/categories.service.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { GamesService } from "../catalog/games/games.service.js";
import { ServersService } from "../catalog/servers/servers.service.js";
import { ServiceCategoriesService } from "../catalog/services/categories/service-categories.service.js";
import { ServicesService } from "../catalog/services/services.service.js";
import { CommunitiesModule } from "../communities/communities.module.js";
import { CommunitiesService } from "../communities/communities.service.js";
import { CustomersModule } from "../customers/customers.module.js";
import { CustomersService } from "../customers/customers.service.js";
import { InventoryModule } from "../inventory/inventory.module.js";
import { InventoryService } from "../inventory/inventory.service.js";
import { PerformanceModule } from "../performance/performance.module.js";
import { PerformanceService } from "../performance/performance.service.js";
import { RealtimeModule } from "../realtime/realtime.module.js";
import { ReferenceModule } from "../reference/reference.module.js";
import { ReferenceCatalogService } from "../reference/reference.service.js";
import { TransactionsModule } from "../transactions/transactions.module.js";
import { TransactionsService } from "../transactions/transactions.service.js";
import { McpController } from "./mcp.controller.js";
import { catalogTools } from "./tools/catalog.js";
import { communityTools } from "./tools/communities.js";
import { customerTools } from "./tools/customers.js";
import { inventoryTools } from "./tools/inventory.js";
import { getMe } from "./tools/me.js";
import { performanceTools } from "./tools/performance.js";
import { referenceTools } from "./tools/reference.js";
import { MCP_TOOLS } from "./tools/tool.js";
import { transactionTools } from "./tools/transactions.js";

@Module({
  imports: [
    AuthModule,
    CatalogModule,
    CustomersModule,
    CommunitiesModule,
    PerformanceModule,
    InventoryModule,
    TransactionsModule,
    RealtimeModule,
    ReferenceModule,
  ],
  controllers: [McpController],
  providers: [
    {
      provide: MCP_TOOLS,
      inject: [
        GamesService,
        AccountsService,
        ServersService,
        CategoriesService,
        ServiceCategoriesService,
        AssetsService,
        ServicesService,
        CustomersService,
        CommunitiesService,
        PerformanceService,
        InventoryService,
        TransactionsService,
        ReferenceCatalogService,
      ],
      useFactory: (
        games: GamesService,
        accounts: AccountsService,
        servers: ServersService,
        categories: CategoriesService,
        serviceCategories: ServiceCategoriesService,
        assets: AssetsService,
        services: ServicesService,
        customers: CustomersService,
        communities: CommunitiesService,
        performance: PerformanceService,
        inventory: InventoryService,
        transactions: TransactionsService,
        reference: ReferenceCatalogService,
      ) => [
        getMe,
        ...catalogTools({ games, accounts, servers, categories, serviceCategories, assets, services }),
        ...transactionTools(transactions),
        ...inventoryTools(inventory),
        ...performanceTools(performance),
        ...customerTools(customers),
        ...communityTools(communities),
        ...referenceTools(reference),
      ],
    },
  ],
})
export class McpModule {}
