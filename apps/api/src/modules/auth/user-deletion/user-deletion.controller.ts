import type { SessionUser } from "@naji/schemas";
import { Controller, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { fromNodeHeaders } from "better-auth/node";
import type { Request } from "express";

import { emailLocale } from "../mail/email-locale.js";
import { CurrentUser } from "../session/current-user.decorator.js";
import { UserDeletionService } from "./user-deletion.service.js";

const REQUEST_LIMIT = 5;
const REQUEST_WINDOW_MS = 15 * 60 * 1000;

@Controller("me/deletion-request")
export class UserDeletionController {
  constructor(@Inject(UserDeletionService) private readonly deletion: UserDeletionService) {}

  @Post()
  @HttpCode(204)
  @Throttle({
    default: {
      limit: REQUEST_LIMIT,
      ttl: REQUEST_WINDOW_MS,
      generateKey: (_context, tracker) => `user-deletion:${tracker}`,
    },
  })
  request(@CurrentUser() user: SessionUser, @Req() request: Request) {
    return this.deletion.request(user, emailLocale({ headers: fromNodeHeaders(request.headers) }));
  }
}
