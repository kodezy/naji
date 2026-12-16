import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import type { Request } from "express";

import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { AppError } from "./app-error.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method)) {
      return true;
    }

    if (!this.isTrustedOrigin(request.headers.origin) || !isAllowedContentType(request.headers["content-type"])) {
      throw new AppError(403, "INVALID_ORIGIN", "Request origin is not allowed");
    }

    return true;
  }

  private isTrustedOrigin(origin: string | undefined): boolean {
    return origin !== undefined && this.config.trustedOrigins.includes(origin);
  }
}

function isAllowedContentType(contentType: string | undefined): boolean {
  const mediaType = contentType?.split(";")[0]?.trim().toLowerCase();

  return mediaType === "application/json" || mediaType === "multipart/form-data";
}
