import { type DynamicModule, Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { HttpErrorFilter } from "../shared/http/http-error.filter.js";
import { prismaModule } from "../shared/prisma/prisma.module.js";
import type { AppConfig } from "./config.js";

@Module({})
export class AppModule {}

export function appModule(config: AppConfig): DynamicModule {
  return {
    module: AppModule,
    imports: [prismaModule(config.databaseUrl)],
    providers: [{ provide: APP_FILTER, useClass: HttpErrorFilter }],
  };
}
