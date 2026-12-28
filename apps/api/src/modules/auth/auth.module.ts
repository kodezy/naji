import { Module } from "@nestjs/common";

import { APP_CONFIG } from "../../shared/config/config.js";
import { MailQueue } from "../../shared/mail/mail-queue.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { RateLimitStore } from "../../shared/rate-limit/rate-limit.store.js";
import { AUTH, createAuth } from "./auth.js";
import { ConnectionsController } from "./connections/connections.controller.js";
import { ConnectionsRepository } from "./connections/connections.repository.js";
import { ConnectionsService } from "./connections/connections.service.js";
import { MeController } from "./session/me.controller.js";

@Module({
  controllers: [MeController, ConnectionsController],
  providers: [
    ConnectionsRepository,
    ConnectionsService,
    {
      provide: AUTH,
      inject: [PrismaService, APP_CONFIG, MailQueue, RateLimitStore, ConnectionsService],
      useFactory: createAuth,
    },
  ],
  exports: [AUTH],
})
export class AuthModule {}
