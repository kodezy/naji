import { type DynamicModule, Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { HttpErrorFilter } from "../shared/http/http-error.filter.js";
import { PrismaModule } from "../shared/prisma/prisma.module.js";
import type { AppConfig } from "./config.js";
import { ConfigModule } from "./config.module.js";

@Module({
  imports: [PrismaModule],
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
