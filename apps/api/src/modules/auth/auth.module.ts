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
import { UserDeletionController } from "./user-deletion/user-deletion.controller.js";
import { UserDeletionRepository } from "./user-deletion/user-deletion.repository.js";
import { UserDeletionService } from "./user-deletion/user-deletion.service.js";

@Module({
  controllers: [MeController, ConnectionsController, UserDeletionController],
  providers: [
    ConnectionsRepository,
    ConnectionsService,
    UserDeletionRepository,
    UserDeletionService,
    {
      provide: AUTH,
      inject: [PrismaService, APP_CONFIG, MailQueue, RateLimitStore, ConnectionsService],
      useFactory: createAuth,
    },
  ],
  exports: [AUTH, UserDeletionService],
})
export class AuthModule {}
