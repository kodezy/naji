import { type CallHandler, type ExecutionContext, Inject, Injectable, type NestInterceptor } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import type { Observable } from "rxjs";
import { tap } from "rxjs/operators";

import { usesAccessTokenAuth } from "../../shared/http/access-token-auth.js";
import { isSafeMethod } from "../../shared/http/safe-methods.js";
import type { AuthenticatedRequest } from "../auth/session/session.guard.js";
import { RealtimeService } from "./realtime.service.js";

@Injectable()
export class RealtimeInterceptor implements NestInterceptor {
  constructor(
    @Inject(RealtimeService) private readonly realtime: RealtimeService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();

    if (isSafeMethod(request.method) || usesAccessTokenAuth(this.reflector, context)) {
      return next.handle();
    }

    return next.handle().pipe(
      tap({
        complete: () => {
          const { user } = request as AuthenticatedRequest;

          if (user) {
            this.realtime.notify(user.id);
          }
        },
      }),
    );
  }
}
