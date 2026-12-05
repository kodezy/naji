import type { SessionUser } from "@naji/schemas";
import { Controller, Get } from "@nestjs/common";

import { CurrentUser } from "./current-user.decorator.js";

@Controller("me")
export class MeController {
  @Get()
  me(@CurrentUser() user: SessionUser): SessionUser {
    return user;
  }
}
