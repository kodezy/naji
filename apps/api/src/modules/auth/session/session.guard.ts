import type { SessionUser } from "@naji/schemas";
import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { fromNodeHeaders } from "better-auth/node";
import type { Request } from "express";

import { usesAccessTokenAuth } from "../../../shared/http/access-token-auth.js";
import { unauthenticated } from "../../../shared/http/app-error.js";
import { isPublic } from "../../../shared/http/public-access.js";
import { AUTH, type Auth } from "../auth.js";

export type AuthenticatedRequest = Request & { user: SessionUser };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (isPublic(this.reflector, context) || usesAccessTokenAuth(this.reflector, context)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.auth.api.getSession({ headers: fromNodeHeaders(request.headers) });

    if (!session) {
      throw unauthenticated();
    }

    const { id, email, name } = session.user;

    request.user = { id, email, name };

    return true;
  }
}
