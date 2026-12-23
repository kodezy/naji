import { type DynamicModule, Global, Module } from "@nestjs/common";

import { MAIL_SENDER, type MailSender } from "./mail.js";
import { MailQueue } from "./mail-queue.js";
import { SmtpMailSender } from "./smtp-mail-sender.js";

@Global()
@Module({})
export class MailModule {
  static forRoot(sender?: MailSender): DynamicModule {
    return {
      module: MailModule,
      providers: [
        sender === undefined
          ? { provide: MAIL_SENDER, useClass: SmtpMailSender }
          : { provide: MAIL_SENDER, useValue: sender },
        MailQueue,
      ],
      exports: [MailQueue],
    };
  }
}
