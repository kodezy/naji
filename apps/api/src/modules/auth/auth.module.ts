import { Module } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { AUTH, createAuth } from "./auth.js";
import { MeController } from "./me.controller.js";

@Module({
  controllers: [MeController],
  providers: [
    {
      provide: AUTH,
      inject: [PrismaService, APP_CONFIG],
      useFactory: (prisma: PrismaService, config: AppConfig) => createAuth(prisma, config),
    },
  ],
  exports: [AUTH],
})
export class AuthModule {}
