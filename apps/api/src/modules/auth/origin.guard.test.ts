import type { ExecutionContext } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../app/config.js";
import { AppError } from "../../shared/http/app-error.js";
import { OriginGuard } from "./origin.guard.js";

const config = loadConfig({
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:5173",
  TRUSTED_ORIGINS: "http://localhost:5173",
});

const guard = new OriginGuard(config);

function contextFor(method: string, headers: Record<string, string>): ExecutionContext {
  const request = { method, headers };

  return { switchToHttp: () => ({ getRequest: () => request }) } as ExecutionContext;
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
});
