import { type DynamicModule, Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { AuthModule } from "../modules/auth/auth.module.js";
import { CatalogModule } from "../modules/catalog/catalog.module.js";
import { CustomersModule } from "../modules/customers/customers.module.js";
import { DashboardModule } from "../modules/dashboard/dashboard.module.js";
import { InventoryModule } from "../modules/inventory/inventory.module.js";
import { TransactionsModule } from "../modules/transactions/transactions.module.js";
import { HttpErrorFilter } from "../shared/http/http-error.filter.js";
import { ObjectStorageModule } from "../shared/object-storage/object-storage.module.js";
import { PrismaModule } from "../shared/prisma/prisma.module.js";
import type { AppConfig } from "./config.js";
import { ConfigModule } from "./config.module.js";

@Module({
  imports: [
    PrismaModule,
    ObjectStorageModule,
    AuthModule,
    CatalogModule,
    CustomersModule,
    DashboardModule,
    InventoryModule,
    TransactionsModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: HttpErrorFilter }],
})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [ConfigModule.forRoot(config)],
    };
  }
}
