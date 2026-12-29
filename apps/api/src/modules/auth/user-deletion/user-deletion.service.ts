import { createHash, randomBytes } from "node:crypto";

import type { Prisma } from "@naji/database";
import type { Locale, SessionUser } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../../shared/config/config.js";
import { AppError } from "../../../shared/http/app-error.js";
import { MailQueue } from "../../../shared/mail/mail-queue.js";
import { accountDeletionEmail } from "../mail/templates.js";
import { WEB_PATHS } from "../web-paths.js";
import { UserDeletionRepository } from "./user-deletion.repository.js";

const LINK_EXPIRES_IN_MS = 60 * 60 * 1000;
const TOKEN_BYTES = 32;

@Injectable()
export class UserDeletionService {
  constructor(
    @Inject(UserDeletionRepository) private readonly users: UserDeletionRepository,
    @Inject(MailQueue) private readonly mail: MailQueue,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async request(user: SessionUser, locale: Locale): Promise<void> {
    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    const link = new URL(WEB_PATHS.deleteAccount, this.config.authUrl);

    link.searchParams.set("token", token);

    await this.users.replaceLink(user.id, hashToken(token), new Date(Date.now() + LINK_EXPIRES_IN_MS));
    await this.mail.enqueue({ to: user.email, ...accountDeletionEmail(locale, link.toString()) });
  }

  async lockForDeletion(tx: Prisma.TransactionClient, userId: string, token: string): Promise<void> {
    await this.users.lock(tx, userId);

    if (!(await this.users.spendLink(tx, userId, hashToken(token)))) {
      throw new AppError(422, "INVALID_DELETION_LINK", "The deletion link is invalid, expired, or already used");
    }
  }

  remove(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    return this.users.remove(tx, userId);
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
