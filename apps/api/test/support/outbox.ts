import type { MailMessage, MailSender } from "../../src/shared/mail/mail.js";

export type Outbox = MailSender & {
  messages: MailMessage[];
  failing: boolean;
  clear(): void;
};

export function createOutbox(): Outbox {
  const outbox: Outbox = {
    messages: [],
    failing: false,
    async send(message) {
      if (outbox.failing) {
        throw new Error("SMTP unavailable");
      }

      outbox.messages.push(message);
    },
    clear() {
      outbox.messages.length = 0;
      outbox.failing = false;
    },
  };

  return outbox;
}

export function linkPath(message: MailMessage | undefined): string {
  const url = message?.text.match(/https?:\/\/\S+/)?.[0];

  if (url === undefined) {
    throw new Error("No email with a link was sent");
  }

  const link = new URL(url);

  return `${link.pathname}${link.search}`;
}
