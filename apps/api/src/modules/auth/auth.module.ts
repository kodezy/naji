import { Module } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { MAIL_SENDER, type MailSender } from "../../shared/mail/mail.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { AUTH, createAuth } from "./auth.js";
import { MeController } from "./me.controller.js";

@Module({
  controllers: [MeController],
  providers: [
    {
      provide: AUTH,
      inject: [PrismaService, APP_CONFIG, MAIL_SENDER],
      useFactory: (prisma: PrismaService, config: AppConfig, mail: MailSender) => createAuth(prisma, config, mail),
    },
  ],
  exports: [AUTH],
})
export class AuthModule {}
