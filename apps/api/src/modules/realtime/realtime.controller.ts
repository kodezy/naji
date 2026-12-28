import type { SessionUser } from "@naji/schemas";
import { Controller, Get, Inject, type MessageEvent, Sse } from "@nestjs/common";
import type { Observable } from "rxjs";

import { CurrentUser } from "../auth/session/current-user.decorator.js";
import { RealtimeService } from "./realtime.service.js";

@Controller("realtime")
export class RealtimeController {
  constructor(@Inject(RealtimeService) private readonly realtime: RealtimeService) {}

  @Get()
  @Sse()
  stream(@CurrentUser() user: SessionUser): Observable<MessageEvent> {
    return this.realtime.stream(user.id);
  }
}
