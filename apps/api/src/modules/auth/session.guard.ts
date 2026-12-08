import type { SessionUser } from "@naji/schemas";
import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { fromNodeHeaders } from "better-auth/node";
import type { Request } from "express";

import { AppError } from "../../shared/http/app-error.js";
import { AUTH, type Auth } from "./auth.js";

export type AuthenticatedRequest = Request & { user: SessionUser };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(AUTH) private readonly auth: Auth) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.auth.api.getSession({ headers: fromNodeHeaders(request.headers) });

    if (!session) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    const { id, email, name } = session.user;

    request.user = { id, email, name };

    return true;
  }
}
