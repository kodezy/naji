import { type ExecutionContext, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";

import { loadConfig } from "../../config/config.js";
import { ACCESS_TOKEN_AUTH_KEY } from "../access-token-auth.js";
import { AppError } from "../app-error.js";
import { OriginGuard } from "../origin.guard.js";

const config = loadConfig({
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  REDIS_URL: "redis://localhost:6379",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:5173",
  TRUSTED_ORIGINS: "http://localhost:5173",
  S3_BUCKET: "naji",
  S3_REGION: "us-east-1",
  S3_ACCESS_KEY_ID: "naji",
  S3_SECRET_ACCESS_KEY: "naji-minio-dev-secret",
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  SMTP_SECURE: "false",
  MAIL_FROM: "Naji <no-reply@naji.dev>",
  GOOGLE_CLIENT_ID: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
  DISCORD_CLIENT_ID: "discord-id",
  DISCORD_CLIENT_SECRET: "discord-secret",
});

const guard = new OriginGuard(config, new Reflector());

class PlainController {
  handler(): void {}
}

class TokenController {
  handler(): void {}
}

SetMetadata(ACCESS_TOKEN_AUTH_KEY, true)(TokenController.prototype, "handler", {
  value: TokenController.prototype.handler,
});

function contextFor(
  method: string,
  headers: Record<string, string>,
  controller: typeof PlainController = PlainController,
): ExecutionContext {
  const request = { method, headers };

  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => controller.prototype.handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

function rejection(context: ExecutionContext): unknown {
  try {
    guard.canActivate(context);
  } catch (error) {
    return error;
  }

  return undefined;
}

describe("OriginGuard", () => {
  it("lets a GET without origin pass", () => {
    expect(guard.canActivate(contextFor("GET", {}))).toBe(true);
  });

  it("rejects a POST from an untrusted origin", () => {
    const error = rejection(contextFor("POST", { origin: "http://evil.example", "content-type": "application/json" }));

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 403, code: "INVALID_ORIGIN" });
  });

  it("rejects a POST without origin", () => {
    expect(rejection(contextFor("POST", { "content-type": "application/json" }))).toMatchObject({
      status: 403,
      code: "INVALID_ORIGIN",
    });
  });

  it("rejects a trusted origin with a text/plain body", () => {
    expect(
      rejection(contextFor("POST", { origin: "http://localhost:5173", "content-type": "text/plain" })),
    ).toMatchObject({ status: 403, code: "INVALID_ORIGIN" });
  });

  it("lets a trusted origin with a JSON body and charset pass", () => {
    const context = contextFor("POST", {
      origin: "http://localhost:5173",
      "content-type": "application/json; charset=utf-8",
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it("lets a trusted origin with a multipart body and boundary pass", () => {
    const context = contextFor("POST", {
      origin: "http://localhost:5173",
      "content-type": "multipart/form-data; boundary=----WebKitFormBoundary7MA4YWxkTrZu0gW",
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it("rejects a multipart POST from an untrusted origin", () => {
    expect(
      rejection(
        contextFor("POST", {
          origin: "http://evil.example",
          "content-type": "multipart/form-data; boundary=----WebKitFormBoundary",
        }),
      ),
    ).toMatchObject({ status: 403, code: "INVALID_ORIGIN" });
  });

  it("lets a POST on an access-token route pass without an origin", () => {
    expect(guard.canActivate(contextFor("POST", {}, TokenController))).toBe(true);
  });
});
