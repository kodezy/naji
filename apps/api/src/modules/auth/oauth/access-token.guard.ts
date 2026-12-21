import { requireMcpAuth } from "@better-auth/mcp";
import { type McpLevel, mcpLevel, type SessionUser } from "@naji/schemas";
import {
  applyDecorators,
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  UseGuards,
} from "@nestjs/common";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";

import { APP_CONFIG, type AppConfig } from "../../../shared/config/config.js";
import { ACCESS_TOKEN_AUTH_KEY } from "../../../shared/http/access-token-auth.js";
import { AppError } from "../../../shared/http/app-error.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { AUTH, type Auth } from "../auth.js";
import { MCP_PATH } from "./oauth.js";

export type AccessTokenUser = SessionUser & { clientId: string; level: McpLevel };

export type AccessTokenRequest = ExpressRequest & { user: AccessTokenUser };

const ACCESS_TOKEN_TYPE = "at+jwt";

@Injectable()
class AccessTokenGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<AccessTokenRequest>();
    const response = http.getResponse<ExpressResponse>();

    if (!hasAccessTokenType(request.headers.authorization)) {
      throw this.unauthenticated(response);
    }

    const claims = await this.verify(request, response);
    const level = mcpLevel(typeof claims.scope === "string" ? claims.scope.split(" ") : []);

    if (level === null) {
      throw this.insufficientScope(response);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: String(claims.sub) },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      throw this.unauthenticated(response);
    }

    request.user = { ...user, clientId: String(claims.azp), level };

    return true;
  }

  private async verify(request: ExpressRequest, response: ExpressResponse): Promise<Record<string, unknown>> {
    let claims: Record<string, unknown> | undefined;

    const guarded = requireMcpAuth(
      this.auth,
      (_request, accessTokenClaims) => {
        claims = accessTokenClaims;

        return new Response(null, { status: 204 });
      },
      { resource: this.resource(), challengeScopes: ["mcp:read"] },
    );
    const result = await guarded(toFetchRequest(request));

    if (claims === undefined) {
      const challenge = result.headers.get("www-authenticate");

      if (challenge) {
        response.setHeader("WWW-Authenticate", challenge);
      }

      throw result.status === 403
        ? new AppError(403, "FORBIDDEN_SCOPE", "The access token does not allow this request")
        : new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    return claims;
  }

  private unauthenticated(response: ExpressResponse): AppError {
    response.setHeader("WWW-Authenticate", `Bearer resource_metadata="${this.metadataUrl()}"`);

    return new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  private insufficientScope(response: ExpressResponse): AppError {
    response.setHeader(
      "WWW-Authenticate",
      `Bearer error="insufficient_scope", scope="mcp:read", resource_metadata="${this.metadataUrl()}"`,
    );

    return new AppError(403, "FORBIDDEN_SCOPE", "The access token does not allow this request");
  }

  private resource(): string {
    return `${this.config.authUrl}${MCP_PATH}`;
  }

  private metadataUrl(): string {
    return `${this.config.authUrl}/.well-known/oauth-protected-resource${MCP_PATH}`;
  }
}

export function AccessTokenAuth(): MethodDecorator & ClassDecorator {
  return applyDecorators(SetMetadata(ACCESS_TOKEN_AUTH_KEY, true), UseGuards(AccessTokenGuard));
}

function hasAccessTokenType(authorization: string | undefined): boolean {
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
  const header = token?.split(".")[0];

  if (!header) {
    return false;
  }

  try {
    return (
      (JSON.parse(Buffer.from(header, "base64url").toString("utf8")) as { typ?: unknown }).typ === ACCESS_TOKEN_TYPE
    );
  } catch {
    return false;
  }
}

function toFetchRequest(request: ExpressRequest): Request {
  const headers = new Headers();

  for (const [name, value] of Object.entries(request.headers)) {
    if (typeof value === "string") {
      headers.set(name, value);
    }
  }

  return new Request(`${request.protocol}://${request.get("host")}${request.originalUrl}`, {
    method: request.method,
    headers,
  });
}
