import { Module } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { MAIL_SENDER, type MailSender } from "../../shared/mail/mail.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { AUTH, createAuth } from "./auth.js";
import { ConnectionsController } from "./connections/connections.controller.js";
import { ConnectionsRepository } from "./connections/connections.repository.js";
import { ConnectionsService } from "./connections/connections.service.js";
import { MeController } from "./me.controller.js";

@Module({
  controllers: [MeController, ConnectionsController],
  providers: [
    ConnectionsRepository,
    ConnectionsService,
    {
      provide: AUTH,
      inject: [PrismaService, APP_CONFIG, MAIL_SENDER, ConnectionsService],
      useFactory: (prisma: PrismaService, config: AppConfig, mail: MailSender, connections: ConnectionsService) =>
        createAuth(prisma, config, mail, connections),
    },
  ],
  exports: [AUTH],
})
export class AuthModule {}
