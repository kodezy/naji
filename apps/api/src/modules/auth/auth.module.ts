import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

import { APP_CONFIG, type AppConfig } from "../../app/config.js";
import { OriginGuard } from "../../shared/http/origin.guard.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { AUTH, createAuth } from "./auth.js";
import { MeController } from "./me.controller.js";
import { SessionGuard } from "./session.guard.js";

@Module({
  controllers: [MeController],
  providers: [
    {
      provide: AUTH,
      inject: [PrismaService, APP_CONFIG],
      useFactory: (prisma: PrismaService, config: AppConfig) => createAuth(prisma, config),
    },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AUTH],
})
export class AuthModule {}
