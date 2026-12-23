import type { INestApplication } from "@nestjs/common";

import type { MailMessage, MailSender } from "../../src/shared/mail/mail.js";
import { MailQueue } from "../../src/shared/mail/mail-queue.js";

const MARKER: MailMessage = { to: "marker@naji.test", subject: "Marker", html: "", text: "" };

export type Outbox = MailSender & {
  failing: boolean;
  delivered(app: INestApplication): Promise<MailMessage[]>;
  clear(app: INestApplication): Promise<void>;
};

export function createOutbox(): Outbox {
  const messages: MailMessage[] = [];
  let reachMarker: () => void = () => {};

  const outbox: Outbox = {
    failing: false,
    async send(message) {
      if (message.to === MARKER.to) {
        reachMarker();
        return;
      }

      if (outbox.failing) {
        throw new Error("SMTP unavailable");
      }

      messages.push(message);
    },
    async delivered(app) {
      const reached = new Promise<void>((resolve) => {
        reachMarker = resolve;
      });

      await app.get(MailQueue).enqueue(MARKER);
      await reached;

      return [...messages];
    },
    async clear(app) {
      await outbox.delivered(app);
      messages.length = 0;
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
